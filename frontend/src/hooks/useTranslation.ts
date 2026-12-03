import { useState, useCallback } from 'react';
import { EN } from '../i18n/en';
import { KN } from '../i18n/kn';
import { HI } from '../i18n/hi';
import { CONFIG } from '../config';

type Language = typeof CONFIG.DEFAULT_LANGUAGE | 'kn' | 'hi';

// Use a generic type for translations to allow different language objects
type TranslationDict = Record<string, string>;

const translations: Record<Language, TranslationDict> = {
  en: EN as unknown as TranslationDict,
  kn: KN as unknown as TranslationDict,
  hi: HI as unknown as TranslationDict,
};

export function useTranslation() {
  const [language, setLanguage] = useState<Language>('en');

  const t = useCallback((key: string, params?: Record<string, string>) => {
    const langDict = translations[language] || translations.en;
    const keys = key.split('.');
    let value: unknown = langDict;

    for (const k of keys) {
      if (typeof value === 'object' && value !== null && k in value) {
        value = (value as Record<string, unknown>)[k];
      } else {
        value = undefined;
        break;
      }
    }

    if (typeof value !== 'string') {
      // Fallback to English
      value = key.split('.').reduce((acc, k) => {
        if (typeof acc === 'object' && acc !== null && k in acc) {
          return (acc as Record<string, unknown>)[k];
        }
        return undefined;
      }, translations.en as unknown);
    }

    let result = String(value);
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        result = result.replace(`{{${k}}}`, v);
      });
    }
    return result;
  }, [language]);

  const switchLanguage = useCallback((lang: Language) => {
    setLanguage(lang);
  }, []);

  return { t, language, switchLanguage, supportedLanguages: CONFIG.SUPPORTED_LANGUAGES };
}

export type { Language };