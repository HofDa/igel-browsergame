import { de } from './de';
import type { LocaleCode, TranslationDictionary, TranslationParams } from './types';

const dictionaries: Record<LocaleCode, TranslationDictionary> = {
  de
};

let activeLocale: LocaleCode = 'de';

export function setLocale(locale: LocaleCode): void {
  activeLocale = locale;
}

export function getLocale(): LocaleCode {
  return activeLocale;
}

export function getDictionary(): TranslationDictionary {
  return dictionaries[activeLocale];
}

export function formatText(template: string, params?: TranslationParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    return value !== undefined ? String(value) : `{${key}}`;
  });
}
