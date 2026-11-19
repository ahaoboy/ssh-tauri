import { platform } from "@tauri-apps/plugin-os";

/**
 * Detect whether the app is running on a mobile device (Android or iOS).
 */
export function isMobile(): boolean {
  try {
    const plat = platform();
    return plat === "android" || plat === "ios";
  } catch {
    return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  }
}

/** Whether the page runs inside a Tauri webview (vs. a plain browser). */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
