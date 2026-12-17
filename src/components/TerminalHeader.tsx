// ── Terminal header bar ─────────────────────────────────────────────────

import { useCallback, useState } from "react";
import {
  AppBar,
  IconButton,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  KeyboardDoubleArrowDown,
  Logout,
  ScreenRotation,
  Terminal as TerminalIcon,
} from "@mui/icons-material";
import { useTerminalTheme } from "../hooks/useTerminalTheme";
import { writeClipboardText } from "../utils/clipboard";
import { useTranslation } from "../i18n";

interface TerminalHeaderProps {
  username: string;
  host: string;
  port: string;
  onDisconnect: () => void;
  onToggleOrientation: () => void;
  toolbarOpen: boolean;
  onToggleToolbar: () => void;
}

export default function TerminalHeader({
  username,
  host,
  port,
  onDisconnect,
  onToggleOrientation,
  toolbarOpen,
  onToggleToolbar,
}: TerminalHeaderProps) {
  const { t } = useTranslation();
  const { chrome } = useTerminalTheme();
  const [copied, setCopied] = useState(false);

  const connection = `${username}@${host}:${port}`;

  const copy = useCallback(async () => {
    try {
      await writeClipboardText(connection);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.warn("Clipboard write failed:", e);
    }
  }, [connection]);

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
          onClick={copy}
          title={t("copyConnection", { connection })}
          sx={{
            flex: 1,
            ml: 0.5,
            fontFamily: "monospace",
            cursor: "pointer",
            userSelect: "none",
            "&:hover": { color: "text.primary" },
          }}
        >
          {copied ? t("copied") : connection}
        </Typography>

        <Tooltip title={t("toggleToolbar")}>
          <IconButton size="small" color="inherit" onClick={onToggleToolbar}>
            <KeyboardDoubleArrowDown
              sx={{
                fontSize: 18,
                transition: "transform 0.2s",
                transform: toolbarOpen ? "rotate(180deg)" : "none",
              }}
            />
          </IconButton>
        </Tooltip>

        <Tooltip title={t("toggleOrientation")}>
          <IconButton
            size="small"
            color="inherit"
            onClick={onToggleOrientation}
          >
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
