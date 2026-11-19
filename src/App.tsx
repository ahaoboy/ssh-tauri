// ── SSH Client — main application controller ──────────────────────────────

import { useEffect, lazy, Suspense } from "react";
import { CssBaseline } from "@mui/material";
import { listen } from "@tauri-apps/api/event";
import { useAutoOrientation } from "./hooks/useAutoOrientation";
import { isMobile, isTauri } from "./utils/platform";
import { translate, toHtmlLang } from "./i18n";
import { pushTerminalData } from "./utils/terminalBuffer";
import { useConnectionStore } from "./store/useConnectionStore";
import { useSettingsStore } from "./store/useSettingsStore";
import LoginForm from "./components/LoginForm";

// xterm.js is heavy — only load it once a session is established.
const TerminalView = lazy(() => import("./components/TerminalView"));

// ── App component ──────────────────────────────────────────────────────────

export default function App() {
  const connectionState = useConnectionStore((state) => state.connectionState);
  const initialize = useConnectionStore((state) => state.initialize);
  const language = useSettingsStore((state) => state.language);

  const isConnected = connectionState === "connected";
  // Mount the terminal as soon as a connection starts so the very first bytes
  // from the remote shell always land in a live parser.
  const showTerminal = isConnected || connectionState === "connecting";

  // Restore persisted configs and the last used connection once.
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Warm up the lazily-loaded terminal chunk while the user is still typing.
  useEffect(() => {
    const preload = () => void import("./components/TerminalView");
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(preload);
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(preload, 1500);
    return () => clearTimeout(id);
  }, []);

  // Follow the backend when the remote session closes on its own.
  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    listen("ssh-closed", () => {
      useConnectionStore.getState().handleSessionClosed();
    })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((e) => console.error("Failed to listen for ssh-closed:", e));

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Capture terminal output from the very first byte, even before the
  // (lazy-loaded) terminal has mounted.
  useEffect(() => {
    if (!isTauri()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;

    listen<string>("ssh-data", (event) => pushTerminalData(event.payload))
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch((e) => console.error("Failed to listen for ssh-data:", e));

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Keep the document language and title in sync with the UI language.
  useEffect(() => {
    document.documentElement.lang = toHtmlLang(language);
    document.title = translate(language, "appTitle");
  }, [language]);

  // Login is always portrait; the terminal follows the screen aspect ratio.
  const orientation =
    isConnected && !isMobile() && window.screen.width > window.screen.height
      ? "landscape"
      : "portrait";
  useAutoOrientation(orientation);

  return (
    <>
      <CssBaseline />
      {showTerminal ? (
        <Suspense fallback={null}>
          <TerminalView connecting={!isConnected} />
        </Suspense>
      ) : (
        <LoginForm />
      )}
    </>
  );
}
