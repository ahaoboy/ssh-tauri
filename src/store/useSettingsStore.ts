// ── Application settings (language) ───────────────────────────────────────

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { detectSystemLanguage, type Language } from "../i18n/languages";

interface SettingsState {
  /** UI language. Defaults to the system locale on first launch. */
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      language: detectSystemLanguage(),
      setLanguage: (language) => set({ language }),
      toggleLanguage: () => set({ language: get().language === "zh" ? "en" : "zh" }),
    }),
    {
      name: "ssh:settings",
      partialize: (state) => ({ language: state.language }),
    },
  ),
);
