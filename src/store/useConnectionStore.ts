// ── Connection store — form, saved configs and SSH lifecycle ─────────────

import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type {
  AuthMethod,
  ConnectionState,
  ConnectParams,
  SavedConfig,
} from "../types";
import type { ParsedSshInput } from "../utils/sshCommandParser";
import type { TranslationKey } from "../i18n/translations";
import { normalizePrivateKey } from "../utils/keyNormalizer";
import { isMobile } from "../utils/platform";
import { resetTerminalBuffer } from "../utils/terminalBuffer";
import {
  loadAllConfigs,
  saveConfig,
  deleteConfig,
  generateConfigId,
  getLastUsedConfigId,
  setLastUsedConfigId,
} from "../utils/configStore";

/** Text fields of the login form. */
export type FormField =
  | "label"
  | "host"
  | "port"
  | "username"
  | "password"
  | "privateKey"
  | "command"
  | "identityFile";

const DEFAULT_PORT = "22";

interface ConnectionStore {
  // ── Form ────────────────────────────────────────────────────
  label: string;
  host: string;
  port: string;
  username: string;
  authMethod: AuthMethod;
  password: string;
  privateKey: string;
  command: string;
  /** Identity file path parsed from a pasted `ssh -i …` command. */
  identityFile: string;
  /** `true` once the user renamed the config manually. */
  labelEdited: boolean;

  // ── Session ─────────────────────────────────────────────────
  connectionState: ConnectionState;
  error: string;
  /** Localized hint key appended to the error message. */
  errorHint: TranslationKey | "";

  // ── Saved configs ───────────────────────────────────────────
  savedConfigs: SavedConfig[];
  selectedConfigId: string;
  initialized: boolean;

  // ── Actions ─────────────────────────────────────────────────
  initialize: () => Promise<void>;
  setField: (field: FormField, value: string) => void;
  setAuthMethod: (method: AuthMethod) => void;
  setSelectedConfigId: (id: string) => void;
  loadConfig: (config: SavedConfig) => void;
  resetForm: () => void;
  applyParsedInput: (parsed: ParsedSshInput) => void;
  /** Best-effort: read the private key at `path` and fill the key field. */
  hydrateIdentityFile: (path: string) => Promise<boolean>;
  saveCurrentConfig: () => Promise<void>;
  removeConfig: (id: string) => Promise<void>;
  connect: () => Promise<void>;
  cancelConnect: () => Promise<void>;
  disconnect: () => Promise<void>;
  handleSessionClosed: () => void;
}

/** Build the form portion of a saved config. */
function configFrom(config: SavedConfig) {
  return {
    label: config.label,
    host: config.host,
    port: config.port || DEFAULT_PORT,
    username: config.username,
    authMethod: config.authMethod,
    password: config.password ?? "",
    privateKey: config.privateKey ?? "",
    command: config.command ?? "",
    identityFile: config.identityFile ?? "",
    labelEdited: true,
    selectedConfigId: config.id,
  };
}

export const useConnectionStore = create<ConnectionStore>()((set, get) => ({
  label: "",
  host: "",
  port: DEFAULT_PORT,
  username: "",
  authMethod: "password",
  password: "",
  privateKey: "",
  command: "",
  identityFile: "",
  labelEdited: false,

  connectionState: "disconnected",
  error: "",
  errorHint: "",

  savedConfigs: [],
  selectedConfigId: "",
  initialized: false,

  /** Load persisted configs once and restore the last used one. */
  initialize: async () => {
    if (get().initialized) return;
    try {
      const configs = await loadAllConfigs();
      const lastId = await getLastUsedConfigId();
      const lastConfig = lastId
        ? configs.find((c) => c.id === lastId)
        : undefined;

      set({ savedConfigs: configs, initialized: true });
      if (lastConfig) set(configFrom(lastConfig));
    } catch (e) {
      console.warn("Failed to initialize saved configs:", e);
      set({ initialized: true });
    }
  },

  setField: (field, value) =>
    set((state) => {
      if (field === "label") return { label: value, labelEdited: true };

      let patch: Partial<ConnectionStore>;
      switch (field) {
        case "host":
          patch = { host: value };
          break;
        case "port":
          patch = { port: value };
          break;
        case "username":
          patch = { username: value };
          break;
        case "password":
          patch = { password: value };
          break;
        case "privateKey":
          patch = { privateKey: value };
          break;
        case "command":
          patch = { command: value };
          break;
        case "identityFile":
          patch = { identityFile: value };
          break;
        default:
          patch = {};
      }
      patch.selectedConfigId = "";

      // Keep the auto-generated label in sync unless the user renamed it.
      if ((field === "host" || field === "username") && !state.labelEdited) {
        const host = field === "host" ? value : state.host;
        const username = field === "username" ? value : state.username;
        patch.label = host && username ? `${username}@${host}` : "";
      }
      return patch;
    }),

  setAuthMethod: (authMethod) => set({ authMethod, selectedConfigId: "" }),

  setSelectedConfigId: (selectedConfigId) => set({ selectedConfigId }),

  loadConfig: (config) => set(configFrom(config)),

  resetForm: () =>
    set({
      label: "",
      host: "",
      port: DEFAULT_PORT,
      username: "",
      authMethod: "password",
      password: "",
      privateKey: "",
      command: "",
      identityFile: "",
      labelEdited: false,
      selectedConfigId: "",
      error: "",
      errorHint: "",
    }),

  /** Fill the form from parsed clipboard data (only fields we actually found). */
  applyParsedInput: (parsed) =>
    set((state) => {
      const next: Partial<ConnectionStore> = {
        selectedConfigId: "",
        error: "",
        errorHint: "",
      };

      if (parsed.host) {
        next.host = parsed.host;
        next.port = parsed.port ?? DEFAULT_PORT;
        next.command = parsed.command ?? "";
      } else if (parsed.command) {
        next.command = parsed.command;
      }
      if (parsed.username) next.username = parsed.username;

      if (parsed.privateKey) {
        next.privateKey =
          normalizePrivateKey(parsed.privateKey) || parsed.privateKey;
        next.authMethod = "privateKey";
        next.identityFile = "";
      } else if (parsed.identityFile) {
        next.identityFile = parsed.identityFile;
        next.authMethod = "privateKey";
      }

      if (!state.labelEdited) {
        const host = next.host ?? state.host;
        const username = next.username ?? state.username;
        next.label = host && username ? `${username}@${host}` : state.label;
      }
      return next;
    }),

  /** Read an identity file referenced by a pasted `ssh -i` command. */
  hydrateIdentityFile: async (path) => {
    const raw = path.trim();
    if (!raw) return false;

    try {
      const contents = await invoke<string>("ssh_read_identity_file", {
        path: raw,
      });
      const key = normalizePrivateKey(contents);
      if (!key) return false;
      set({ privateKey: key, authMethod: "privateKey" });
      return true;
    } catch (e) {
      // Unreadable paths (mobile sandbox, remote host) keep the hint visible.
      console.warn("Failed to read identity file:", e);
      return false;
    }
  },

  /** Create or update the config for the current form values. */
  saveCurrentConfig: async () => {
    const state = get();
    if (!state.host || !state.username) return;

    const id = state.selectedConfigId || generateConfigId();
    const config: SavedConfig = {
      id,
      label: state.label || `${state.username}@${state.host}`,
      host: state.host,
      port: state.port,
      username: state.username,
      authMethod: state.authMethod,
      password: state.password,
      privateKey: state.privateKey,
      command: state.command,
      identityFile: state.identityFile,
    };
    await saveConfig(config);
    set({
      savedConfigs: await loadAllConfigs(),
      selectedConfigId: id,
      labelEdited: true,
    });
  },

  removeConfig: async (id) => {
    await deleteConfig(id);
    const savedConfigs = await loadAllConfigs();
    set((state) => ({
      savedConfigs,
      selectedConfigId:
        state.selectedConfigId === id ? "" : state.selectedConfigId,
    }));
  },

  connect: async () => {
    const state = get();
    if (
      !state.host ||
      !state.username ||
      state.connectionState === "connecting"
    )
      return;

    // A new session must not inherit output buffered from a previous one.
    resetTerminalBuffer();
    set({ connectionState: "connecting", error: "", errorHint: "" });

    try {
      const params: ConnectParams = {
        host: state.host,
        port: parseInt(state.port, 10) || 22,
        username: state.username,
        cols: 80,
        rows: 24,
      };

      if (state.authMethod === "privateKey" && state.privateKey.trim()) {
        params.privateKey = normalizePrivateKey(state.privateKey);
      } else if (state.password) {
        params.password = state.password;
      }

      if (state.command.trim()) {
        params.command = state.command.trim();
      }

      await invoke("ssh_connect", { params });
      set({ connectionState: "connected" });

      // Persist the config that just connected successfully.
      const current = get();
      const existing =
        current.savedConfigs.find((c) => c.id === current.selectedConfigId) ??
        current.savedConfigs.find(
          (c) => c.host === current.host && c.username === current.username,
        );
      const config: SavedConfig = {
        id: existing?.id ?? generateConfigId(),
        label:
          current.label ||
          existing?.label ||
          `${current.username}@${current.host}`,
        host: current.host,
        port: current.port,
        username: current.username,
        authMethod: current.authMethod,
        password: current.password,
        privateKey: current.privateKey,
        command: current.command,
        identityFile: current.identityFile,
      };
      await saveConfig(config);
      await setLastUsedConfigId(config.id);
      set({
        savedConfigs: await loadAllConfigs(),
        selectedConfigId: config.id,
        labelEdited: true,
      });
    } catch (e) {
      const message = String(e);
      if (/cancelled/i.test(message)) {
        set({ error: "", errorHint: "", connectionState: "disconnected" });
        return;
      }
      set({
        error: message,
        errorHint:
          isMobile() && /timed out/i.test(message) ? "mobileTimeoutHint" : "",
        connectionState: "error",
      });
    }
  },

  cancelConnect: async () => {
    try {
      await invoke("ssh_cancel_connect");
    } catch (e) {
      console.warn("SSH cancel error:", e);
    }
  },

  disconnect: async () => {
    try {
      await invoke("ssh_disconnect");
    } catch (e) {
      console.warn("SSH disconnect error:", e);
    }
    set({ connectionState: "disconnected", error: "", errorHint: "" });
  },

  /** Backend closed the session (server-side exit or network drop). */
  handleSessionClosed: () => {
    const { connectionState } = get();
    if (connectionState === "connected" || connectionState === "connecting") {
      set({ connectionState: "disconnected" });
    }
  },
}));
