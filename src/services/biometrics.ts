/**
 * App lock (lesson 36): the ONLY file that imports expo-local-authentication.
 *
 * The module asks the PHONE to check who is holding it: fingerprint, face, or
 * the phone's own PIN / pattern / password. The app never sees a fingerprint
 * or a PIN; it only gets back "yes, that was the owner" or "no". That is why
 * the privacy policy can say biometric data never leaves the device: it never
 * even reaches our JavaScript.
 *
 * SDK 58 API (docs.expo.dev/versions/v58.0.0/sdk/local-authentication):
 * - `getEnrolledLevelAsync()` → SecurityLevel: NONE (no screen lock at all),
 *   SECRET (PIN/pattern only), BIOMETRIC_WEAK, BIOMETRIC_STRONG.
 * - `authenticateAsync(options)` → `{ success: true }` or
 *   `{ success: false, error }` with codes like 'user_cancel', 'lockout'.
 * Included in Expo Go; Face ID on iOS needs a development build (the
 * `faceIDPermission` plugin option in app.json sets its Info.plist text).
 */
import * as LocalAuthentication from 'expo-local-authentication';

/** Can this phone lock the app? Only when it has SOME screen lock: no lock, nothing to ask for. */
export type LockSupport = 'ready' | 'noScreenLock';

export async function lockSupport(): Promise<LockSupport> {
  try {
    const level = await LocalAuthentication.getEnrolledLevelAsync();
    return level === LocalAuthentication.SecurityLevel.NONE ? 'noScreenLock' : 'ready';
  } catch {
    return 'noScreenLock';
  }
}

/** 'cancelled' is the user closing the prompt; anything else that is not a pass is 'failed'. */
export type UnlockResult = 'unlocked' | 'cancelled' | 'failed';

/**
 * True while the phone's prompt is open. On some Android phones the PIN
 * fallback is a separate screen that sends the app to the BACKGROUND; the
 * lock gate reads this so that unlocking never counts as leaving the app.
 * A module value, not state: nothing renders from it.
 */
let prompting = false;
export const isPrompting = (): boolean => prompting;

/**
 * Show the phone's own unlock prompt. `disableDeviceFallback` stays false (the
 * default): after a few wrong fingers the phone offers its PIN, so a cut
 * finger or a phone without a fingerprint reader can still get in.
 */
export async function unlockWithDevice(promptMessage: string, cancelLabel: string): Promise<UnlockResult> {
  prompting = true;
  try {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel });
    if (result.success) return 'unlocked';
    return result.error === 'user_cancel' || result.error === 'system_cancel' || result.error === 'app_cancel'
      ? 'cancelled'
      : 'failed';
  } catch {
    return 'failed';
  } finally {
    prompting = false;
  }
}
