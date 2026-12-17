// ── Application settings (language) ───────────────────────────────────────

import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import { detectSystemLanguage, type Language } from "../i18n/languages";
import { getAppStore } from "../utils/appStore";

interface SettingsState {
  /** UI language. Defaults to the system locale on first launch. */
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
}

/** Persist settings in the shared Tauri store. */
const tauriStateStorage: StateStorage = {
  getItem: async (name) => {
    const store = await getAppStore();
    return (await store.get<string>(name)) ?? null;
  },
  setItem: async (name, value) => {
    const store = await getAppStore();
    await store.set(name, value);
    await store.save();
  },
  removeItem: async (name) => {
    const store = await getAppStore();
    await store.delete(name);
    await store.save();
  },
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      language: detectSystemLanguage(),
      setLanguage: (language) => set({ language }),
      toggleLanguage: () =>
        set({ language: get().language === "zh" ? "en" : "zh" }),
    }),
    {
      name: "ssh:settings",
      storage: createJSONStorage(() => tauriStateStorage),
      partialize: (state) => ({ language: state.language }),
    },
  ),
);
