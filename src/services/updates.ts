/**
 * Over-the-air updates (lesson 34), the ONLY file that imports expo-updates.
 *
 * An installed build carries its JavaScript inside the APK. `eas update`
 * publishes a NEW bundle to Expo's update service on a channel ("preview",
 * "production", set per build profile in eas.json); a build on that channel
 * checks on every launch (`checkAutomatically: ON_LOAD`) and, with
 * `fallbackToCacheTimeout: 0`, never makes the user wait: the new bundle
 * downloads in the background and runs from the NEXT launch.
 *
 * What an update can change: JavaScript and assets only. A new native module
 * or permission still needs a new build; `runtimeVersion: { policy:
 * "fingerprint" }` in app.json hashes the native side, so a bundle is only
 * ever offered to builds whose native code matches it.
 *
 * In Expo Go and development builds the update API is disabled (JS comes from
 * the dev server), so every function here answers "disabled" instead of
 * throwing. Verified against docs.expo.dev/versions/v58.0.0/sdk/updates/.
 */
import * as Updates from 'expo-updates';

export interface RunningUpdate {
  /** false in Expo Go, development builds, or a build without an update URL */
  enabled: boolean;
  /** "preview" / "production"; null when disabled */
  channel: string | null;
  /** the first 7 characters of the running update's id; null when running the bundle inside the APK */
  shortId: string | null;
  /** ISO date the running update was published; null for the embedded bundle */
  createdAt: string | null;
}

export function runningUpdate(): RunningUpdate {
  const enabled = Updates.isEnabled && !__DEV__;
  return {
    enabled,
    channel: enabled ? Updates.channel : null,
    shortId: enabled && !Updates.isEmbeddedLaunch && Updates.updateId ? Updates.updateId.slice(0, 7) : null,
    createdAt: enabled && !Updates.isEmbeddedLaunch && Updates.createdAt ? Updates.createdAt.toISOString() : null,
  };
}

export type UpdateCheck = 'disabled' | 'up-to-date' | 'downloaded';

/** Asks the update service, and downloads the new bundle if there is one. Never restarts by itself. */
export async function checkAndDownloadUpdate(): Promise<UpdateCheck> {
  if (!runningUpdate().enabled) return 'disabled';
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return 'up-to-date';
  await Updates.fetchUpdateAsync();
  return 'downloaded';
}

/** Restarts the app on the downloaded bundle. Call only after the user agreed: unsaved input is lost. */
export async function restartIntoUpdate(): Promise<void> {
  await Updates.reloadAsync();
}
