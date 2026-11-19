// ── Terminal view — orchestrator for the connected SSH session ──────────

import { useRef, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PhysicalSize } from "@tauri-apps/api/dpi";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Box } from "@mui/material";
import { isMobile } from "../utils/platform";
import { readClipboardText } from "../utils/clipboard";
import { useTerminalTheme } from "../hooks/useTerminalTheme";
import { useTwoFingerScroll } from "../hooks/useTwoFingerScroll";
import { useConnectionStore } from "../store/useConnectionStore";
import { useTerminalStore } from "../store/useTerminalStore";
import TerminalHeader from "./TerminalHeader";
import KeyToolbar from "./KeyToolbar";

// ── Component ────────────────────────────────────────────────────────────

export default function TerminalView() {
  const username = useConnectionStore((state) => state.username);
  const host = useConnectionStore((state) => state.host);
  const port = useConnectionStore((state) => state.port);
  const disconnect = useConnectionStore((state) => state.disconnect);

  const toolbarOpen = useTerminalStore((state) => state.toolbarOpen);
  const toggleToolbar = useTerminalStore((state) => state.toggleToolbar);
  const forcedRotation = useTerminalStore((state) => state.forcedRotation);
  const toggleForcedRotation = useTerminalStore((state) => state.toggleForcedRotation);

  const terminalRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);

  // ── Mobile two-finger scroll hook ──────────────────────────────────
  const { gestureProps, touchAction, isMobile: isMobileDevice } = useTwoFingerScroll(terminalRef);

  // ── Theme-aware colors ──────────────────────────────────────────
  const { xterm: xtermTheme, pageBg } = useTerminalTheme();

  // ── Send raw bytes to the SSH session ──────────────────────────────
  const sendKey = useCallback((key: string) => {
    invoke("ssh_write", { data: key }).catch((e) => console.error("ssh_write error:", e));
  }, []);

  // ── Orientation toggle ────────────────────────────────────────────
  const handleToggleOrientation = useCallback(async () => {
    if (!isMobile()) {
      // ── Desktop (Tauri): swap window width/height ──────────
      try {
        const win = getCurrentWindow();
        const size = await win.innerSize();
        if (size.width > 0 && size.height > 0) {
          await win.setSize(new PhysicalSize(size.height, size.width));
          return;
        }
      } catch (e) {
        console.error("Failed to toggle orientation via window resize:", e);
        // Fall through
      }
    }

    // ── Mobile / fallback: native orientation lock ───────────
    try {
      const current = window.screen.orientation?.type ?? "";
      const target = current.startsWith("portrait") ? "landscape" : "portrait";
      await (
        window.screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        }
      ).lock?.(target);
      return;
    } catch {
      console.warn("Orientation lock unavailable, using CSS fallback");
    }
    toggleForcedRotation();
  }, [toggleForcedRotation]);

  // ── Mount terminal and subscribe to backend events ───────────────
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

    term.onData((data) => {
      invoke("ssh_write", { data }).catch((e) => console.error("ssh_write error:", e));
    });

    // Handle Ctrl+V / Cmd+V via keydown (reliable in Tauri webview)
    term.attachCustomKeyEventHandler((e) => {
      if (e.type === "keydown" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        readClipboardText()
          .then((text) => {
            if (text) {
              invoke("ssh_write", { data: text }).catch((err) =>
                console.error("ssh_write error:", err),
              );
            }
          })
          .catch(() => {});
        return false;
      }
      return true;
    });

    term.open(container);
    fitAddon.fit();
    term.focus();

    // Block the browser paste event from reaching xterm (keydown handler pastes).
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    container.addEventListener("paste", onPaste, true);

    // Backend → terminal data
    const unlistenData = listen<string>("ssh-data", (event) => {
      term.write(event.payload);
    });

    // Keep the backend PTY size in sync with the rendered terminal
    const resizeSubscription = term.onResize(({ cols, rows }) => {
      invoke("ssh_resize", { cols, rows, widthPx: 0, heightPx: 0 }).catch((e) =>
        console.error("ssh_resize error:", e),
      );
    });

    const observer = new ResizeObserver(() => fitAddon.fit());
    observer.observe(container);

    return () => {
      container.removeEventListener("paste", onPaste, true);
      observer.disconnect();
      resizeSubscription.dispose();
      unlistenData.then((unlisten) => unlisten()).catch(() => {});
      term.dispose();
      termRef.current = null;
    };
    // Terminal is created once per session; theme updates are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Apply theme changes to the live terminal ───────────────────
  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = xtermTheme;
  }, [xtermTheme]);

  // ── Render ───────────────────────────────────────────────────────
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100dvh",
        bgcolor: pageBg,
        pt: "var(--safe-area-top, 0px)",
        pb: "var(--safe-area-bottom, 0px)",
        ...(forcedRotation
          ? {
              transform: `rotate(${forcedRotation}deg)`,
              transformOrigin: "center center",
              width: "100dvh",
              height: "100dvw",
              position: "fixed",
              top: "50%",
              left: "50%",
              ml: "-50dvh",
              mt: "-50dvw",
            }
          : {}),
      }}
    >
      <TerminalHeader
        username={username}
        host={host}
        port={port}
        onDisconnect={() => void disconnect()}
        onToggleOrientation={handleToggleOrientation}
        toolbarOpen={toolbarOpen}
        onToggleToolbar={toggleToolbar}
      />

      <KeyToolbar onSendKey={sendKey} open={toolbarOpen} />

      <Box
        ref={terminalRef}
        {...gestureProps}
        sx={{
          flex: 1,
          p: 1,
          overflow: "hidden",
          // Prevent browser touch gestures (scroll/bounce) on mobile only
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
          "& .xterm-viewport::-webkit-scrollbar-track": {
            background: "transparent",
          },
          "& .xterm-viewport::-webkit-scrollbar-thumb": {
            background: "#30363d",
            borderRadius: 4,
          },
        }}
      />
    </Box>
  );
}
