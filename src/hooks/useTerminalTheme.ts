// ── Theme-derived terminal colors ────────────────────────────────────────

import { useMemo } from "react";
import { useTheme } from "@mui/material/styles";
import {
  TERMINAL_THEME_DARK,
  TERMINAL_THEME_LIGHT,
  CHROME_COLORS,
} from "../constants/terminal";

/**
 * Terminal colours derived from the active MUI theme, so the terminal and the
 * surrounding UI always switch together.
 */
export function useTerminalTheme() {
  const isDark = useTheme().palette.mode === "dark";

  return useMemo(
    () => ({
      isDark,
      xterm: isDark ? TERMINAL_THEME_DARK : TERMINAL_THEME_LIGHT,
      chrome: isDark ? CHROME_COLORS.dark : CHROME_COLORS.light,
      /** Page background for the terminal view. */
      pageBg: isDark ? "#0d1117" : "#ffffff",
    }),
    [isDark],
  );
}
