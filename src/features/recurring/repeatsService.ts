/** Device-local storage for "Not a repeat" (lesson 43); see repeatsSlice.ts for why it is not in Firestore. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const keyFor = (uid: string) => `repeats.dismissed.${uid}`;

export async function loadDismissedRepeats(uid: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(uid));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === 'string') : [];
  } catch {
    return []; // unreadable storage only means a dismissed suggestion comes back
  }
}

export async function saveDismissedRepeats(uid: string, keys: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(uid), JSON.stringify(keys));
  } catch {
    // best effort
  }
}
