/**
 * Where the language comes from (lesson 35): the user's saved choice, else the
 * phone's language. The only file that imports expo-localization; screens
 * never touch AsyncStorage directly (the Remember-me pattern).
 *
 * expo-localization (SDK 58, included in Expo Go): `getLocales()` returns the
 * device's preferred locales, most preferred first, never empty;
 * `languageCode` is "ta" for Tamil and may be null.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { LANGUAGES, type Language } from './types';

const KEY = 'app.language';

const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

/** The phone's own language, if the app speaks it; English otherwise. */
export function deviceLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode;
    return isLanguage(code) ? code : 'en';
  } catch {
    return 'en';
  }
}

/** The saved choice, or the phone's language when the user never chose. */
export async function loadLanguage(): Promise<Language> {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    return isLanguage(saved) ? saved : deviceLanguage();
  } catch {
    return deviceLanguage(); // unreadable storage must never block startup
  }
}

export async function saveLanguage(language: Language): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, language);
  } catch {
    // Not saved means the next launch follows the phone again; nothing worth an alert.
  }
}
