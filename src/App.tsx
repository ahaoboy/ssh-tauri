// ── SSH Client — main application controller ──────────────────────────────

import { useEffect, lazy, Suspense } from "react";
import { CssBaseline } from "@mui/material";
import { listen } from "@tauri-apps/api/event";
import { useAutoOrientation } from "./hooks/useAutoOrientation";
import { isMobile } from "./utils/platform";
import { translate, toHtmlLang } from "./i18n";
import { pushTerminalData } from "./utils/terminalBuffer";
import { useConnectionStore } from "./store/useConnectionStore";
import { useSettingsStore } from "./store/useSettingsStore";
import LoginForm from "./components/LoginForm";

// xterm.js is heavy — only load it once a session is established.
const TerminalView = lazy(() => import("./components/TerminalView"));

// ── App component ──────────────────────────────────────────────────────────

export default function App() {
  const isConnected = useConnectionStore((state) => state.connectionState === "connected");
  const initialize = useConnectionStore((state) => state.initialize);
  const language = useSettingsStore((state) => state.language);

  // Restore persisted configs and the last used connection once.
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Follow the backend when the remote session closes on its own.
  useEffect(() => {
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
      {isConnected ? (
        <Suspense fallback={null}>
          <TerminalView />
        </Suspense>
      ) : (
        <LoginForm />
      )}
    </>
  );
}
