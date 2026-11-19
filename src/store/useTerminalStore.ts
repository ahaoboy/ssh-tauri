// ── Terminal UI store — state that must survive terminal remounts ────────

import { create } from "zustand";

interface TerminalUiState {
  /** Keyboard toolbar visibility. */
  toolbarOpen: boolean;
  /** CSS fallback rotation in degrees (0 or 90) for devices without orientation lock. */
  forcedRotation: number;
  toggleToolbar: () => void;
  setToolbarOpen: (open: boolean) => void;
  toggleForcedRotation: () => void;
}

export const useTerminalStore = create<TerminalUiState>()((set) => ({
  toolbarOpen: false,
  forcedRotation: 0,
  toggleToolbar: () => set((state) => ({ toolbarOpen: !state.toolbarOpen })),
  setToolbarOpen: (toolbarOpen) => set({ toolbarOpen }),
  toggleForcedRotation: () =>
    set((state) => ({ forcedRotation: state.forcedRotation === 0 ? 90 : 0 })),
}));
