// ── SSH login form component ─────────────────────────────────────────────

import { useState, useCallback, useEffect } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  FormHelperText,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  Visibility,
  VisibilityOff,
  Key,
  Password,
  Save,
  Delete,
  ContentPaste,
  Translate,
} from "@mui/icons-material";
import { useShallow } from "zustand/react/shallow";
import type { AuthMethod } from "../types";
import type { ParsedSshInput } from "../utils/sshCommandParser";
import { normalizePrivateKey } from "../utils/keyNormalizer";
import { readClipboardText } from "../utils/clipboard";
import { parseSshInput } from "../utils/sshCommandParser";
import { useConnectionStore, type FormField } from "../store/useConnectionStore";
import { useTranslation } from "../i18n";

// ── Component ────────────────────────────────────────────────────────────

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

  const setField = useConnectionStore((state) => state.setField);
  const setAuthMethod = useConnectionStore((state) => state.setAuthMethod);
  const loadConfig = useConnectionStore((state) => state.loadConfig);
  const resetForm = useConnectionStore((state) => state.resetForm);
  const saveCurrentConfig = useConnectionStore((state) => state.saveCurrentConfig);
  const removeConfig = useConnectionStore((state) => state.removeConfig);
  const connect = useConnectionStore((state) => state.connect);
  const cancelConnect = useConnectionStore((state) => state.cancelConnect);
  const applyParsedInput = useConnectionStore((state) => state.applyParsedInput);
  const hydrateIdentityFile = useConnectionStore((state) => state.hydrateIdentityFile);

  const [showPassword, setShowPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<{ severity: "success" | "error"; message: string } | null>(
    null,
  );

  // ── Handlers ────────────────────────────────────────────────
  const handleFieldChange = useCallback(
    (field: FormField, value: string) => setField(field, value),
    [setField],
  );

  const handlePrivateKeyBlur = useCallback(() => {
    if (form.privateKey.trim()) {
      const normalized = normalizePrivateKey(form.privateKey);
      if (normalized) setField("privateKey", normalized);
    }
  }, [form.privateKey, setField]);

  /** Apply parsed clipboard data, including reading a referenced key file. */
  const applyParsed = useCallback(
    async (parsed: ParsedSshInput) => {
      applyParsedInput(parsed);

      const loaded = parsed.identityFile ? await hydrateIdentityFile(parsed.identityFile) : false;

      setNotice({
        severity: "success",
        message: t(loaded ? "pasteKeyLoaded" : "pasteSuccess"),
      });
    },
    [applyParsedInput, hydrateIdentityFile, t],
  );

  /** Parse clipboard text and fill the form. Returns false when nothing matched. */
  const fillFromText = useCallback(
    async (text: string): Promise<boolean> => {
      const parsed = parseSshInput(text);
      if (!parsed) return false;
      await applyParsed(parsed);
      return true;
    },
    [applyParsed],
  );

  const handlePasteFromClipboard = useCallback(async () => {
    try {
      const text = await readClipboardText();
      if (!(await fillFromText(text))) {
        setNotice({ severity: "error", message: t("pasteNoMatch") });
      }
    } catch (e) {
      console.warn("Clipboard read failed:", e);
      setNotice({ severity: "error", message: t("pasteFailed") });
    }
  }, [fillFromText, t]);

  // Paste anywhere on the login page to auto-fill (unless typing into a field).
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData("text/plain") ?? "";
      if (!text.trim()) return;

      const parsed = parseSshInput(text);
      if (!parsed) return;

      const target = event.target as HTMLElement | null;
      const editable = target?.closest("input, textarea, [contenteditable='true']");
      // A key pasted into the key field should be pasted normally.
      if (editable && parsed.kind === "privateKey") return;
      // Inside other fields, only hijack full ssh commands.
      if (editable && parsed.kind !== "ssh" && parsed.kind !== "url") return;

      event.preventDefault();
      void applyParsed(parsed);
    };

    document.addEventListener("paste", onPaste, true);
    return () => document.removeEventListener("paste", onPaste, true);
  }, [applyParsed]);

  // ── Render ─────────────────────────────────────────────────
  return (
    <Box
      sx={{
        position: "relative",
        display: "flex",
        minHeight: "100dvh",
        alignItems: "center",
        justifyContent: "center",
        p: 2,
        pt: "calc(var(--safe-area-top, 0px) + 16px)",
        pb: "calc(var(--safe-area-bottom, 0px) + 16px)",
      }}
    >
      {/* Top-right actions: paste + language switcher */}
      <Box
        sx={{
          position: "fixed",
          top: "calc(var(--safe-area-top, 0px) + 8px)",
          right: "calc(var(--safe-area-right, 0px) + 12px)",
          zIndex: (theme2) => theme2.zIndex.appBar,
          display: "flex",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Tooltip title={t("pasteHint")}>
          <Button
            size="small"
            variant="outlined"
            color="inherit"
            onClick={handlePasteFromClipboard}
            startIcon={<ContentPaste fontSize="small" />}
            sx={{ textTransform: "none", minWidth: 0, borderRadius: 5, px: 1.5 }}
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
            sx={{ textTransform: "none", minWidth: 0, borderRadius: 5, px: 1.5 }}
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
          ...(isNarrow && { bgcolor: "transparent" }),
        }}
      >
        {/* ── Header ─────────────────────────────────── */}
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
              sx={{ width: 100, height: 100 }}
            />
          </Box>
          <Typography variant="h5" sx={{ fontWeight: 600 }} gutterBottom>
            {t("appTitle")}
          </Typography>
        </Box>

        {/* ── Saved configs quick-select ─────────────── */}
        <FormControl size="small" fullWidth sx={{ mb: 1.5 }}>
          <InputLabel>{t("savedConfigs")}</InputLabel>
          <Select
            value={form.selectedConfigId}
            label={t("savedConfigs")}
            onChange={(e) => {
              const id = e.target.value;
              if (id === "__new__") {
                resetForm();
                return;
              }
              const cfg = form.savedConfigs.find((c) => c.id === id);
              if (cfg) loadConfig(cfg);
            }}
          >
            <MenuItem value="__new__" dense>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "primary.main" }}>
                {t("newConfig")}
              </Box>
            </MenuItem>
            {form.savedConfigs.length === 0 ? (
              <MenuItem disabled dense>
                <em>{t("noSavedConfigs")}</em>
              </MenuItem>
            ) : (
              form.savedConfigs.map((cfg) => (
                <MenuItem key={cfg.id} value={cfg.id} dense>
                  {cfg.label || `${cfg.username}@${cfg.host}:${cfg.port}`}
                </MenuItem>
              ))
            )}
          </Select>
        </FormControl>

        {/* ── Form ───────────────────────────────────── */}
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.connecting) void connect();
          }}
          sx={{ display: "flex", flexDirection: "column", gap: 2 }}
        >
          {/* Config name */}
          <TextField
            label={t("configName")}
            placeholder={t("configNamePlaceholder")}
            value={form.label}
            onChange={(e) => handleFieldChange("label", e.target.value)}
          />

          {/* Host + Port */}
          <Box sx={{ display: "flex", gap: 1.5 }}>
            <TextField
              label={t("host")}
              placeholder={t("hostPlaceholder")}
              value={form.host}
              onChange={(e) => handleFieldChange("host", e.target.value)}
              required
              sx={{ flex: 2 }}
            />
            <TextField
              label={t("port")}
              type="number"
              value={form.port}
              onChange={(e) => handleFieldChange("port", e.target.value)}
              slotProps={{ htmlInput: { min: 1, max: 65535 } }}
              sx={{ flex: 1 }}
            />
          </Box>

          {/* Username */}
          <TextField
            label={t("username")}
            placeholder={t("usernamePlaceholder")}
            value={form.username}
            onChange={(e) => handleFieldChange("username", e.target.value)}
            required
          />

          {/* Auth method */}
          <FormControl>
            <InputLabel>{t("authentication")}</InputLabel>
            <Select
              value={form.authMethod}
              label={t("authentication")}
              onChange={(e) => setAuthMethod(e.target.value as AuthMethod)}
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

          {/* Password / Private Key */}
          {form.authMethod === "password" ? (
            <TextField
              label={t("passwordLabel")}
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={(e) => handleFieldChange("password", e.target.value)}
              placeholder="••••••••"
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        size="small"
                        onClick={() => setShowPassword((v) => !v)}
                        edge="end"
                        tabIndex={-1}
                        aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                      >
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
          ) : (
            <>
              {form.identityFile && !form.privateKey && (
                <FormHelperText sx={{ mx: 0, mt: -1 }}>
                  {t("identityFileHint", { path: form.identityFile })}
                </FormHelperText>
              )}
              <TextField
                label={t("privateKeyLabel")}
                multiline
                minRows={4}
                maxRows={8}
                value={form.privateKey}
                onChange={(e) => handleFieldChange("privateKey", e.target.value)}
                onBlur={handlePrivateKeyBlur}
                placeholder={t("privateKeyPlaceholder")}
                slotProps={{
                  htmlInput: {
                    sx: { fontFamily: "monospace", fontSize: 13 },
                  },
                }}
              />
            </>
          )}

          {/* Remote command (-t flag) */}
          <TextField
            label={t("commandLabel")}
            placeholder={t("commandPlaceholder")}
            value={form.command}
            onChange={(e) => handleFieldChange("command", e.target.value)}
          />

          {/* Error */}
          {form.error && (
            <FormHelperText error sx={{ mx: 0, whiteSpace: "pre-line" }}>
              {form.error}
              {form.errorHint ? `\n\n${t(form.errorHint)}` : ""}
            </FormHelperText>
          )}

          {/* Action buttons */}
          <Box sx={{ display: "flex", gap: 1 }}>
            {form.connecting ? (
              <Button
                type="button"
                variant="outlined"
                color="error"
                onClick={() => void cancelConnect()}
                startIcon={<CircularProgress size={16} color="inherit" />}
                sx={{ flex: 2 }}
              >
                {t("cancel")}
              </Button>
            ) : (
              <Button
                type="submit"
                variant="contained"
                disabled={!form.host || !form.username}
                sx={{ flex: 2 }}
              >
                {t("connect")}
              </Button>
            )}

            <Tooltip title={t("saveConfig")}>
              <span>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => saveCurrentConfig()}
                  disabled={!form.host || !form.username || form.connecting}
                  aria-label={t("saveConfig")}
                  sx={{ minWidth: 40, px: 1, height: "100%" }}
                >
                  <Save fontSize="small" />
                </Button>
              </span>
            </Tooltip>

            {form.selectedConfigId && (
              <Tooltip title={confirmDelete ? t("confirmDeleteHint") : t("deleteConfig")}>
                <Button
                  variant="contained"
                  color={confirmDelete ? "warning" : "error"}
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    setConfirmDelete(false);
                    removeConfig(form.selectedConfigId);
                    resetForm();
                  }}
                  onBlur={() => setConfirmDelete(false)}
                  disabled={form.connecting}
                  aria-label={t("deleteConfig")}
                  sx={{ minWidth: 40, px: 1, height: "100%" }}
                >
                  <Delete fontSize="small" />
                </Button>
              </Tooltip>
            )}
          </Box>
        </Box>
      </Paper>

      {/* Paste feedback */}
      <Snackbar
        open={notice !== null}
        autoHideDuration={2600}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={notice?.severity ?? "info"}
          variant="filled"
          onClose={() => setNotice(null)}
          sx={{ width: "100%" }}
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
