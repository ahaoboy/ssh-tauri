// ── Design tokens: spacing, safe areas and shared style helpers ───────────

import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";

type Sx = SystemStyleObject<Theme>;

/** Safe-area aware CSS variables (declared in the theme's CssBaseline). */
export const SAFE_AREA = {
  top: "var(--safe-area-top, 0px)",
  right: "var(--safe-area-right, 0px)",
  bottom: "var(--safe-area-bottom, 0px)",
  left: "var(--safe-area-left, 0px)",
} as const;

/** Full-viewport, vertically centred screen that respects notches. */
export const centeredScreen: Sx = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  minHeight: "100dvh",
  p: 2,
  pt: `calc(${SAFE_AREA.top} + 16px)`,
  pb: `calc(${SAFE_AREA.bottom} + 16px)`,
};

/** Fixed action row pinned to the top-right corner. */
export const topActions: Sx = {
  position: "fixed",
  top: `calc(${SAFE_AREA.top} + 8px)`,
  right: `calc(${SAFE_AREA.right} + 12px)`,
  zIndex: (theme) => theme.zIndex.appBar,
  display: "flex",
  alignItems: "center",
  gap: 1,
};

/** Compact pill button used by the top-right toolbar. */
export const pillButton: Sx = {
  textTransform: "none",
  minWidth: 0,
  borderRadius: 999,
  px: 1.5,
};

/** Full-height column that the terminal view occupies. */
export const terminalScreen: Sx = {
  display: "flex",
  flexDirection: "column",
  height: "100dvh",
  pt: SAFE_AREA.top,
  pb: SAFE_AREA.bottom,
};

/** Row of primary actions under the login form. */
export const actionRow: Sx = {
  display: "flex",
  alignItems: "center",
  gap: 1,
};

/** Uniform height for every action button so the row lines up. */
export const actionButton: Sx = {
  height: 40,
  whiteSpace: "nowrap",
};

/** Square icon-only action button matching {@link actionButton}. */
export const iconActionButton: Sx = {
  ...actionButton,
  minWidth: 44,
  px: 1,
};

/** Wrapper that keeps a disabled button hover-able inside a Tooltip. */
export const tooltipChild: Sx = {
  display: "inline-flex",
};

/** CSS fallback rotation for platforms without orientation locking. */
export function rotatedScreen(degrees: number): Sx {
  if (!degrees) return {};
  return {
    transform: `rotate(${degrees}deg)`,
    transformOrigin: "center center",
    width: "100dvh",
    height: "100dvw",
    position: "fixed",
    top: "50%",
    left: "50%",
    ml: "-50dvh",
    mt: "-50dvw",
  };
}
