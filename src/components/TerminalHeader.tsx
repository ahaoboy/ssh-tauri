// ── Terminal header bar ─────────────────────────────────────────────────

import { AppBar, IconButton, Toolbar, Tooltip, Typography } from "@mui/material";
import { useState, useCallback } from "react";
import {
  Terminal as TerminalIcon,
  Logout,
  ScreenRotation,
  KeyboardDoubleArrowDown,
} from "@mui/icons-material";
import { useTerminalTheme } from "../hooks/useTerminalTheme";
import { useTranslation } from "../i18n";
import { writeClipboardText } from "../utils/clipboard";

// ── Props ────────────────────────────────────────────────────────────────

interface TerminalHeaderProps {
  username: string;
  host: string;
  port: string;
  onDisconnect: () => void;
  onToggleOrientation: () => void;
  toolbarOpen: boolean;
  onToggleToolbar: () => void;
}

// ── Component ────────────────────────────────────────────────────────────

export default function TerminalHeader({
  username,
  host,
  port,
  onDisconnect,
  onToggleOrientation,
  toolbarOpen,
  onToggleToolbar,
}: TerminalHeaderProps) {
  const [copied, setCopied] = useState(false);
  const { chrome } = useTerminalTheme();
  const { t } = useTranslation();

  const connectionString = `${username}@${host}:${port}`;

  const handleCopy = useCallback(async () => {
    try {
      await writeClipboardText(connectionString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.warn("Clipboard write failed:", e);
    }
  }, [connectionString]);

  return (
    <AppBar
      position="static"
      color="transparent"
      elevation={0}
      sx={{
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: chrome.bg,
        backdropFilter: "blur(8px)",
      }}
    >
      <Toolbar variant="dense" sx={{ gap: 0.5 }}>
        <TerminalIcon sx={{ fontSize: 18, color: "primary.main" }} />
        <Typography
          variant="body2"
          color="text.secondary"
          noWrap
          onClick={handleCopy}
          title={t("copyConnection", { connection: connectionString })}
          sx={{
            flex: 1,
            fontFamily: "monospace",
            ml: 0.5,
            cursor: "pointer",
            userSelect: "none",
            "&:hover": { color: "text.primary" },
          }}
        >
          {copied ? t("copied") : connectionString}
        </Typography>

        <Tooltip title={t("toggleToolbar")}>
          <IconButton size="small" color="inherit" onClick={onToggleToolbar}>
            <KeyboardDoubleArrowDown
              sx={{
                fontSize: 18,
                transform: toolbarOpen ? "rotate(180deg)" : "none",
                transition: "transform 0.2s",
              }}
            />
          </IconButton>
        </Tooltip>

        <Tooltip title={t("toggleOrientation")}>
          <IconButton size="small" color="inherit" onClick={onToggleOrientation}>
            <ScreenRotation sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>

        <Tooltip title={t("disconnect")}>
          <IconButton size="small" color="error" onClick={onDisconnect}>
            <Logout sx={{ fontSize: 18 }} />
          </IconButton>
        </Tooltip>
      </Toolbar>
    </AppBar>
  );
}
