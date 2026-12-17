// ── Translation helpers and the `useTranslation` hook ────────────────────

import { useCallback } from "react";
import { useSettingsStore } from "../store/useSettingsStore";
import { dictionaries, type TranslationKey } from "./translations";
import type { Language } from "./languages";

export type { TranslationKey } from "./translations";
export type { Language } from "./languages";
export {
  LANGUAGES,
  LANGUAGE_LABELS,
  detectSystemLanguage,
  toHtmlLang,
} from "./languages";

export type TranslateParams = Record<string, string | number>;

/**
 * Translate a key for the given language, interpolating `{name}` placeholders.
 * Missing keys fall back to English, then to the key itself.
 */
export function translate(
  language: Language,
  key: TranslationKey,
  params?: TranslateParams,
): string {
  const template = dictionaries[language]?.[key] ?? dictionaries.en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Access the current language and a bound `t()` function. */
export function useTranslation() {
  const language = useSettingsStore((state) => state.language);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const toggleLanguage = useSettingsStore((state) => state.toggleLanguage);

  const t = useCallback(
    (key: TranslationKey, params?: TranslateParams) =>
      translate(language, key, params),
    [language],
  );

  return { t, language, setLanguage, toggleLanguage };
}
