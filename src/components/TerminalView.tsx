// ── Terminal view — orchestrator for the connected SSH session ──────────

import { useCallback, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PhysicalSize } from "@tauri-apps/api/dpi";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Box, CircularProgress, Typography } from "@mui/material";
import { useShallow } from "zustand/react/shallow";
import { isMobile, isTauri } from "../utils/platform";
import { readClipboardText } from "../utils/clipboard";
import { attachTerminalWriter } from "../utils/terminalBuffer";
import { useTerminalTheme } from "../hooks/useTerminalTheme";
import { useTwoFingerScroll } from "../hooks/useTwoFingerScroll";
import { useConnectionStore } from "../store/useConnectionStore";
import { useTerminalStore } from "../store/useTerminalStore";
import { useTranslation } from "../i18n";
import { rotatedScreen, terminalScreen } from "../styles";
import TerminalHeader from "./TerminalHeader";
import KeyToolbar from "./KeyToolbar";

/** Write raw terminal input to the SSH session. */
function writeToSession(data: string): void {
  invoke("ssh_write", { data }).catch((e) =>
    console.error("ssh_write error:", e),
  );
}

interface TerminalViewProps {
  /** `true` while the connection is still being established. */
  connecting: boolean;
}

export default function TerminalView({ connecting }: TerminalViewProps) {
  const { t } = useTranslation();
  const terminalRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);

  const { username, host, port, disconnect, cancelConnect } =
    useConnectionStore(
      useShallow((state) => ({
        username: state.username,
        host: state.host,
        port: state.port,
        disconnect: state.disconnect,
        cancelConnect: state.cancelConnect,
      })),
    );

  const { toolbarOpen, toggleToolbar, forcedRotation, toggleForcedRotation } =
    useTerminalStore(
      useShallow((state) => ({
        toolbarOpen: state.toolbarOpen,
        toggleToolbar: state.toggleToolbar,
        forcedRotation: state.forcedRotation,
        toggleForcedRotation: state.toggleForcedRotation,
      })),
    );

  const {
    gestureProps,
    touchAction,
    isMobile: isMobileDevice,
  } = useTwoFingerScroll(terminalRef);
  const { xterm: xtermTheme, chrome, pageBg } = useTerminalTheme();

  // ── Rotate: desktop resizes the window, mobile locks the orientation ──
  const toggleOrientation = useCallback(async () => {
    if (!isMobile() && isTauri()) {
      try {
        const win = getCurrentWindow();
        const { width, height } = await win.innerSize();
        if (width > 0 && height > 0) {
          await win.setSize(new PhysicalSize(height, width));
          return;
        }
      } catch (e) {
        console.error("Failed to resize window:", e);
      }
    }

    try {
      const orientation = window.screen.orientation as ScreenOrientation & {
        lock?: (value: string) => Promise<void>;
      };
      const target = orientation?.type?.startsWith("portrait")
        ? "landscape"
        : "portrait";
      await orientation?.lock?.(target);
      return;
    } catch {
      // Fall back to a CSS rotation below.
    }
    toggleForcedRotation();
  }, [toggleForcedRotation]);

  // ── Create the terminal once per session ──────────────────────────
  useEffect(() => {
    const container = terminalRef.current;
    if (!container || termRef.current) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: isMobile() ? 12 : 14,
      fontFamily: "'Cascadia Code', 'Fira Code', 'JetBrains Mono', monospace",
      theme: xtermTheme,
      allowProposedApi: true,
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    termRef.current = term;

    term.onData(writeToSession);

    // Ctrl/Cmd+V: read the clipboard ourselves (reliable inside the webview).
    term.attachCustomKeyEventHandler((event) => {
      if (event.type !== "keydown" || !(event.ctrlKey || event.metaKey))
        return true;
      if (event.key.toLowerCase() !== "v") return true;
      event.preventDefault();
      readClipboardText()
        .then((text) => text && writeToSession(text))
        .catch(() => {});
      return false;
    });

    term.open(container);
    fitAddon.fit();
    term.focus();

    // Replay buffered output; unparsed chunks are re-queued if this terminal
    // is torn down before finishing (React StrictMode) so no reply is lost.
    const detachWriter = attachTerminalWriter((data, onParsed) =>
      term.write(data, onParsed),
    );

    const resizeSubscription = term.onResize(({ cols, rows }) => {
      invoke("ssh_resize", { cols, rows, widthPx: 0, heightPx: 0 }).catch((e) =>
        console.error("ssh_resize error:", e),
      );
    });

    const observer = new ResizeObserver(() => fitAddon.fit());
    observer.observe(container);

    return () => {
      observer.disconnect();
      resizeSubscription.dispose();
      detachWriter();
      term.dispose();
      termRef.current = null;
    };
    // Terminal is created once per session; theme changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = xtermTheme;
  }, [xtermTheme]);

  return (
    <Box
      sx={{
        ...terminalScreen,
        position: "relative",
        bgcolor: pageBg,
        ...rotatedScreen(forcedRotation),
      }}
    >
      <TerminalHeader
        username={username}
        host={host}
        port={port}
        onDisconnect={() => void (connecting ? cancelConnect() : disconnect())}
        onToggleOrientation={toggleOrientation}
        toolbarOpen={toolbarOpen}
        onToggleToolbar={toggleToolbar}
      />

      <KeyToolbar onSendKey={writeToSession} open={toolbarOpen} />

      <Box sx={{ position: "relative", flex: 1, minHeight: 0 }}>
        <Box
          ref={terminalRef}
          {...gestureProps}
          sx={{
            position: "absolute",
            inset: 0,
            p: 1,
            overflow: "hidden",
            touchAction,
            cursor: "default",
            "& .xterm": { height: "100%" },
            "& .xterm-viewport": {
              WebkitOverflowScrolling: "touch",
              overscrollBehavior: "none",
              scrollbarWidth: "thin",
            },
            "& .xterm-viewport::-webkit-scrollbar": {
              width: isMobileDevice ? 8 : 6,
            },
            "& .xterm-viewport::-webkit-scrollbar-thumb": {
              background: chrome.scrollbar,
              borderRadius: 4,
            },
          }}
        />

        {/* The terminal stays mounted while connecting: the remote shell may
            start emitting (e.g. terminal capability queries) before the
            handshake finishes, and those bytes must reach a live parser. */}
        {connecting && (
          <Box
            sx={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 2,
              bgcolor: pageBg,
            }}
          >
            <CircularProgress size={32} />
            <Typography variant="body2" color="text.secondary">
              {t("connecting")}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
