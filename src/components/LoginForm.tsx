// ── SSH login form ───────────────────────────────────────────────────────

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  FormHelperText,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  ContentPaste,
  Delete,
  Key,
  Password,
  Save,
  Translate,
  Visibility,
  VisibilityOff,
} from "@mui/icons-material";
import { useShallow } from "zustand/react/shallow";
import type { AuthMethod } from "../types";
import type { ParsedSshInput } from "../utils/sshCommandParser";
import { parseSshInput } from "../utils/sshCommandParser";
import { normalizePrivateKey } from "../utils/keyNormalizer";
import { readClipboardText } from "../utils/clipboard";
import {
  useConnectionStore,
  type FormField,
} from "../store/useConnectionStore";
import { useTranslation } from "../i18n";
import {
  centeredScreen,
  pillButton,
  topActions,
  actionButton,
  actionRow,
  iconActionButton,
  tooltipChild,
} from "../styles";

const NEW_CONFIG = "__new__";

type Notice = { severity: "success" | "error"; message: string } | null;

export default function LoginForm() {
  const { t, language, toggleLanguage } = useTranslation();
  const theme = useTheme();
  const isNarrow = useMediaQuery(theme.breakpoints.down("sm"));

  const form = useConnectionStore(
    useShallow((state) => ({
      label: state.label,
      host: state.host,
      port: state.port,
      username: state.username,
      authMethod: state.authMethod,
      password: state.password,
      privateKey: state.privateKey,
      command: state.command,
      identityFile: state.identityFile,
      connecting: state.connectionState === "connecting",
      error: state.error,
      errorHint: state.errorHint,
      savedConfigs: state.savedConfigs,
      selectedConfigId: state.selectedConfigId,
    })),
  );

  const {
    setField,
    setAuthMethod,
    loadConfig,
    resetForm,
    saveCurrentConfig,
    removeConfig,
    connect,
    cancelConnect,
    applyParsedInput,
    hydrateIdentityFile,
  } = useConnectionStore.getState();

  const [showSecret, setShowSecret] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const set = useCallback(
    (field: FormField) => (event: React.ChangeEvent<HTMLInputElement>) =>
      setField(field, event.target.value),
    [setField],
  );

  /** Apply parsed clipboard data, loading a referenced `-i` key file. */
  const applyParsed = useCallback(
    async (parsed: ParsedSshInput) => {
      applyParsedInput(parsed);
      const loaded = parsed.identityFile
        ? await hydrateIdentityFile(parsed.identityFile)
        : false;
      setNotice({
        severity: "success",
        message: t(loaded ? "pasteKeyLoaded" : "pasteSuccess"),
      });
    },
    [applyParsedInput, hydrateIdentityFile, t],
  );

  const handlePaste = useCallback(async () => {
    try {
      const parsed = parseSshInput(await readClipboardText());
      if (!parsed) {
        setNotice({ severity: "error", message: t("pasteNoMatch") });
        return;
      }
      await applyParsed(parsed);
    } catch (e) {
      console.warn("Clipboard read failed:", e);
      setNotice({ severity: "error", message: t("pasteFailed") });
    }
  }, [applyParsed, t]);

  // Paste an ssh command anywhere on the page to auto-fill the form.
  useEffect(() => {
    const onPaste = async (event: ClipboardEvent) => {
      const parsed = parseSshInput(
        event.clipboardData?.getData("text/plain") ?? "",
      );
      if (!parsed) return;

      const editable = (event.target as HTMLElement | null)?.closest(
        "input, textarea, [contenteditable='true']",
      );
      // Let real fields handle their own content: keys go into the key field,
      // and only full ssh commands are hijacked from other inputs.
      if (
        editable &&
        (parsed.kind === "privateKey" || parsed.kind === "target")
      )
        return;

      event.preventDefault();
      try {
        await applyParsed(parsed);
      } catch (e) {
        console.warn("Paste handling failed:", e);
        setNotice({ severity: "error", message: t("pasteFailed") });
      }
    };

    document.addEventListener("paste", onPaste, true);
    return () => document.removeEventListener("paste", onPaste, true);
  }, [applyParsed, t]);

  // A new selection always starts with a clean delete confirmation.
  useEffect(() => setConfirmDelete(false), [form.selectedConfigId]);

  const canSave = Boolean(form.host && form.username) && !form.connecting;

  return (
    <Box sx={centeredScreen}>
      {/* Top-right actions: paste + language switcher */}
      <Box sx={topActions}>
        <Tooltip title={t("pasteHint")}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={handlePaste}
            startIcon={<ContentPaste fontSize="small" />}
            sx={pillButton}
          >
            {t("pasteFromClipboard")}
          </Button>
        </Tooltip>
        <Tooltip title={t("switchLanguage")}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={toggleLanguage}
            startIcon={<Translate fontSize="small" />}
            sx={pillButton}
          >
            {language === "zh" ? "中文" : "EN"}
          </Button>
        </Tooltip>
      </Box>

      <Paper
        elevation={isNarrow ? 0 : 3}
        sx={{
          width: "100%",
          maxWidth: 440,
          p: isNarrow ? 2 : 4,
          bgcolor: isNarrow ? "transparent" : undefined,
        }}
      >
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <Box
            component="a"
            href="https://github.com/ahaoboy/ssh-tauri"
            target="_blank"
            rel="noopener noreferrer"
            sx={{ display: "inline-block", cursor: "pointer" }}
          >
            <Box
              component="img"
              src="/icon.png"
              alt={t("appTitle")}
              sx={{ width: 88, height: 88 }}
            />
          </Box>
          <Box
            component="h1"
            sx={{ m: 0, mt: 1, fontSize: "1.4rem", fontWeight: 600 }}
          >
            {t("appTitle")}
          </Box>
        </Box>

        <Stack
          component="form"
          spacing={2}
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.connecting) void connect();
          }}
        >
          {/* Saved configs */}
          <FormControl fullWidth>
            <InputLabel>{t("savedConfigs")}</InputLabel>
            <Select
              value={form.selectedConfigId}
              label={t("savedConfigs")}
              onChange={(e) => {
                const id = e.target.value;
                if (id === NEW_CONFIG) {
                  resetForm();
                  return;
                }
                const config = form.savedConfigs.find((c) => c.id === id);
                if (config) loadConfig(config);
              }}
            >
              <MenuItem value={NEW_CONFIG}>{t("newConfig")}</MenuItem>
              {form.savedConfigs.length === 0 ? (
                <MenuItem value="" disabled>
                  <em>{t("noSavedConfigs")}</em>
                </MenuItem>
              ) : (
                form.savedConfigs.map((config) => (
                  <MenuItem key={config.id} value={config.id}>
                    {config.label ||
                      `${config.username}@${config.host}:${config.port}`}
                  </MenuItem>
                ))
              )}
            </Select>
          </FormControl>

          <TextField
            label={t("configName")}
            placeholder={t("configNamePlaceholder")}
            value={form.label}
            onChange={set("label")}
          />

          <Stack direction="row" spacing={1.5}>
            <TextField
              label={t("host")}
              placeholder={t("hostPlaceholder")}
              value={form.host}
              onChange={set("host")}
              required
              sx={{ flex: 2 }}
            />
            <TextField
              label={t("port")}
              type="number"
              value={form.port}
              onChange={set("port")}
              slotProps={{ htmlInput: { min: 1, max: 65535 } }}
              sx={{ flex: 1 }}
            />
          </Stack>

          <TextField
            label={t("username")}
            placeholder={t("usernamePlaceholder")}
            value={form.username}
            onChange={set("username")}
            required
          />

          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <FormControl fullWidth sx={{ flex: 1 }}>
              <InputLabel>{t("authentication")}</InputLabel>
              <Select
                value={form.authMethod}
                label={t("authentication")}
                onChange={(e) => {
                  setAuthMethod(e.target.value as AuthMethod);
                  setShowSecret(false);
                }}
              >
                <MenuItem value="password">
                  <Password sx={{ mr: 1, fontSize: 18 }} />
                  {t("authPassword")}
                </MenuItem>
                <MenuItem value="privateKey">
                  <Key sx={{ mr: 1, fontSize: 18 }} />
                  {t("authPrivateKey")}
                </MenuItem>
              </Select>
            </FormControl>
            <IconButton
              size="small"
              tabIndex={-1}
              onClick={() => setShowSecret((v) => !v)}
              aria-label={t(showSecret ? "hideSecret" : "showSecret")}
              title={t(showSecret ? "hideSecret" : "showSecret")}
              sx={{ flexShrink: 0 }}
            >
              {showSecret ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          </Box>

          {form.authMethod === "password" ? (
            <TextField
              label={t("passwordLabel")}
              type={showSecret ? "text" : "password"}
              value={form.password}
              onChange={set("password")}
              placeholder="••••••••"
            />
          ) : (
            <Stack spacing={0.5}>
              <TextField
                label={t("privateKeyLabel")}
                multiline
                minRows={4}
                maxRows={8}
                value={form.privateKey}
                onChange={set("privateKey")}
                placeholder={t("privateKeyPlaceholder")}
                onBlur={() => {
                  const key = normalizePrivateKey(form.privateKey);
                  if (key && key !== form.privateKey)
                    setField("privateKey", key);
                }}
                slotProps={{
                  htmlInput: {
                    sx: {
                      fontFamily: "monospace",
                      fontSize: 13,
                      colorScheme: theme.palette.mode,
                      WebkitTextSecurity: showSecret ? "none" : "disc",
                      "&::-webkit-scrollbar": { width: 8 },
                      "&::-webkit-scrollbar-track": {
                        background: "transparent",
                      },
                      "&::-webkit-scrollbar-thumb": {
                        backgroundColor:
                          theme.palette.mode === "dark"
                            ? "rgba(255, 255, 255, 0.3)"
                            : "rgba(0, 0, 0, 0.3)",
                        borderRadius: 4,
                      },
                    },
                  },
                }}
              />
              {form.identityFile && !form.privateKey && (
                <FormHelperText>
                  {t("identityFileHint", { path: form.identityFile })}
                </FormHelperText>
              )}
            </Stack>
          )}

          <TextField
            label={t("commandLabel")}
            placeholder={t("commandPlaceholder")}
            value={form.command}
            onChange={set("command")}
          />

          {form.error && (
            <FormHelperText error sx={{ whiteSpace: "pre-line" }}>
              {form.error}
              {form.errorHint ? `\n\n${t(form.errorHint)}` : ""}
            </FormHelperText>
          )}

          <Box sx={actionRow}>
            {form.connecting ? (
              <Button
                variant="outlined"
                color="error"
                onClick={() => void cancelConnect()}
                startIcon={<CircularProgress size={16} color="inherit" />}
                sx={{ ...actionButton, flex: 2 }}
              >
                {t("cancel")}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="contained"
                disabled={!form.host || !form.username}
                sx={{ ...actionButton, flex: 2 }}
              >
                {t("connect")}
              </Button>
            )}

            <Tooltip title={t("saveConfig")}>
              <Box component="span" sx={tooltipChild}>
                <Button
                  variant="contained"
                  onClick={saveCurrentConfig}
                  disabled={!canSave}
                  aria-label={t("saveConfig")}
                  sx={iconActionButton}
                >
                  <Save fontSize="small" />
                </Button>
              </Box>
            </Tooltip>

            {form.selectedConfigId && (
              <Tooltip
                title={t(confirmDelete ? "confirmDeleteHint" : "deleteConfig")}
              >
                <Button
                  variant="contained"
                  color={confirmDelete ? "warning" : "error"}
                  disabled={form.connecting}
                  aria-label={t("deleteConfig")}
                  onClick={async () => {
                    if (!confirmDelete) return setConfirmDelete(true);
                    await removeConfig(form.selectedConfigId);
                    resetForm();
                  }}
                  sx={iconActionButton}
                >
                  <Delete fontSize="small" />
                </Button>
              </Tooltip>
            )}
          </Box>
        </Stack>
      </Paper>

      <Snackbar
        open={notice !== null}
        autoHideDuration={2600}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={notice?.severity}
          variant="filled"
          onClose={() => setNotice(null)}
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
