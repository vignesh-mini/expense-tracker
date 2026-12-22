/**
 * The app's translations (lesson 35). In a component:
 *
 *   const t = useT();
 *   <Text>{t.home.recent}</Text>
 *   <Text>{t.common.items(count)}</Text>
 *
 * `t` IS the dictionary for the current language, so keys are checked by
 * TypeScript and autocomplete, and there is no string-key lookup to mistype.
 * Switching language re-renders every component that called useT, because
 * useT reads the language from the store.
 */
import { useAppSelector } from '@/app/hooks';
import { selectLanguage } from './languageSlice';
import { stringsFor } from './locale';
import type { Strings } from './types';

export function useT(): Strings {
  return stringsFor(useAppSelector(selectLanguage));
}

export { applyLanguage, languageSet, selectLanguage } from './languageSlice';
export { loadLanguage } from './languageService';
export { currentStrings, dateLocale, stringsFor } from './locale';
export { LANGUAGES, type Language, type Strings } from './types';
