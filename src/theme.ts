// ── MUI theme: palette, typography, component defaults and global CSS ────

import { createTheme } from "@mui/material/styles";

/**
 * Create the application theme.
 * `mode` follows the system `prefers-color-scheme` preference.
 */
export function createAppTheme(mode: "light" | "dark") {
  return createTheme({
    palette: {
      mode,
      ...(mode === "dark"
        ? { background: { default: "#0d1117", paper: "#161b22" } }
        : { background: { default: "#f6f8fa", paper: "#ffffff" } }),
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: [
        "-apple-system",
        "BlinkMacSystemFont",
        '"Segoe UI"',
        "Roboto",
        '"Helvetica Neue"',
        "Arial",
        "sans-serif",
      ].join(","),
      h5: { fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          // Safe-area insets (the viewport meta tag uses `viewport-fit=cover`)
          ":root": {
            "--safe-area-top": "env(safe-area-inset-top, 0px)",
            "--safe-area-bottom": "env(safe-area-inset-bottom, 0px)",
            "--safe-area-left": "env(safe-area-inset-left, 0px)",
            "--safe-area-right": "env(safe-area-inset-right, 0px)",
          },
          body: {
            margin: 0,
            // Prevent pinch-zoom and double-tap zoom
            touchAction: "manipulation",
          },
          "*": {
            WebkitTapHighlightColor: "transparent",
            WebkitTouchCallout: "none",
          },
          ".xterm": { padding: 4 },
        },
      },
      MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
      MuiSelect: { defaultProps: { size: "small" } },
      MuiButton: {
        defaultProps: { size: "medium", disableElevation: true },
        styleOverrides: { root: { textTransform: "none" } },
      },
      MuiTooltip: { defaultProps: { enterTouchDelay: 400 } },
      MuiDialog: { defaultProps: { fullWidth: true } },
    },
  });
}
