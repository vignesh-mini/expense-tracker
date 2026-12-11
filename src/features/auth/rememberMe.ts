/**
 * "Remember me" on this device.
 *
 * Firebase already persists the session in AsyncStorage (see services/
 * firebase.ts), so the app stays signed in by default. This flag records the
 * user's CHOICE: when it is off, useAuthListener signs the restored session
 * out on the next cold start, before any screen can show it. The email is
 * kept only when the box is ticked, so the next login is one tap shorter.
 *
 * A tiny storage service like this is the pattern for any device-local
 * preference: screens never touch AsyncStorage directly, and every read has
 * a safe default.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'auth.rememberMe';

export interface RememberMe {
  remember: boolean;
  email: string;
}

const DEFAULT: RememberMe = { remember: true, email: '' };

export async function loadRememberMe(): Promise<RememberMe> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const parsed = JSON.parse(raw) as Partial<RememberMe>;
    return {
      remember: parsed.remember !== false,
      email: typeof parsed.email === 'string' ? parsed.email : '',
    };
  } catch {
    return DEFAULT; // corrupt or unavailable storage must never block login
  }
}

export async function saveRememberMe(value: RememberMe): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // best effort: losing this preference is not worth an error dialog
  }
}
