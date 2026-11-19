// ── Clipboard helpers ─────────────────────────────────────────────────────
//
// The Web Clipboard API rejects with `NotAllowedError` when the webview
// document is not focused (e.g. right after the native window regains focus).
// The Tauri clipboard plugin has no such restriction, so prefer it and fall
// back to the browser API for plain-browser development.

import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";

/** Read text from the system clipboard. */
export async function readClipboardText(): Promise<string> {
  try {
    return await readText();
  } catch (e) {
    if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      return navigator.clipboard.readText();
    }
    throw e;
  }
}

/** Write text to the system clipboard. */
export async function writeClipboardText(text: string): Promise<void> {
  try {
    await writeText(text);
  } catch (e) {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    throw e;
  }
}
