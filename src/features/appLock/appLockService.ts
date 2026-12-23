/**
 * Where the App lock switch is saved (lesson 36): AsyncStorage on THIS phone,
 * like the language and Remember me. A lock is about who holds this phone, so
 * it must not follow the account to another device or to a household member.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'app.lock';

export async function loadAppLock(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === '1';
  } catch {
    return false; // unreadable storage must never block startup
  }
}

export async function saveAppLock(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, enabled ? '1' : '0');
  } catch {
    // Not saved means the next launch starts with the lock off; the switch shows that honestly.
  }
}
