// ── Supported languages and system-locale detection ──────────────────────

export const LANGUAGES = ["en", "zh"] as const;

export type Language = (typeof LANGUAGES)[number];

/** Human-readable language names, shown in the language switcher. */
export const LANGUAGE_LABELS: Record<Language, string> = {
  en: "English",
  zh: "中文",
};

/**
 * Resolve the best supported language from the system locale.
 * Tauri webviews report the OS locale through `navigator.language(s)`.
 */
export function detectSystemLanguage(): Language {
  try {
    const locales = [navigator.language, ...(navigator.languages ?? [])].filter(
      Boolean,
    );
    for (const locale of locales) {
      const normalized = locale.toLowerCase();
      if (normalized.startsWith("zh")) return "zh";
      if (normalized.startsWith("en")) return "en";
    }
  } catch {
    // `navigator` unavailable (non-browser context) — fall through
  }
  return "en";
}

/** HTML `lang` attribute for a supported language. */
export function toHtmlLang(language: Language): string {
  return language === "zh" ? "zh-CN" : "en";
}
