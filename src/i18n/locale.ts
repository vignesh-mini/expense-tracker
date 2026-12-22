/**
 * The current language as a plain MODULE value (lesson 35), for the code that
 * runs outside React: the date helpers in utils/format.ts ("Today", "Mon, 21
 * Dec" in the right language) and nothing else.
 *
 * Redux is still the source of truth (`selectLanguage`); `changeLanguage` and
 * the startup load write here first and then dispatch, so by the time any
 * component re-renders in the new language, the date helpers already speak it.
 * Components never read this module: they call `useT()`.
 */
import { en } from './en';
import { ta } from './ta';
import type { Language, Strings } from './types';

const STRINGS: Record<Language, Strings> = { en, ta };

/** Intl locale per language: Indian English and Tamil (India). Numbers stay en-IN in both (₹1,86,191). */
const DATE_LOCALE: Record<Language, string> = { en: 'en-IN', ta: 'ta-IN' };

let current: Language = 'en';

export function setCurrentLanguage(language: Language): void {
  current = language;
}

export function currentLanguage(): Language {
  return current;
}

export function stringsFor(language: Language): Strings {
  return STRINGS[language];
}

/** The strings for the current language, for non-React helpers. */
export function currentStrings(): Strings {
  return STRINGS[current];
}

/** The Intl locale dates should be written in right now. */
export function dateLocale(): string {
  return DATE_LOCALE[current];
}
