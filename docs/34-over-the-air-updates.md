# 34. Over-the-air updates with EAS Update

A fix to a selector should not need a new APK, a Play review and every user tapping Update. `expo-updates` lets an installed build download new JavaScript and assets from Expo's update service and run them on the next launch. Release audit item L16 asked for this before the first store upload, because adding it later means every early install can never receive an update.

## What changed

- `npx expo install expo-updates` (SDK 58: `~58.0.24`). It is a native module: Expo Go ignores it, and the next EAS build includes it.
- `app.json`:
  - `"updates": { "url": "https://u.expo.dev/<projectId>", "checkAutomatically": "ON_LOAD", "fallbackToCacheTimeout": 0 }`: check on every launch, never make the user wait; a new bundle downloads in the background and runs from the NEXT launch.
  - `"runtimeVersion": { "policy": "fingerprint" }`: the runtime version is a hash of the native side (SDK, native modules, config plugins). A JS update is only offered to builds with the same fingerprint, so adding a native module can never push JS to a build that lacks it. `appVersion` would also work but relies on remembering to bump `version` whenever native code changes.
- `eas.json`: `"channel": "preview"` on the preview profile, `"channel": "production"` on production. A build listens to its channel; `eas update --channel preview` reaches only preview APKs.
- `package.json`: `npm run update:preview -- "Fix the week totals"` and `npm run update:production -- "…"` (`eas update --channel … --environment … --message`). `--environment` is required from SDK 55: it pulls the same `EXPO_PUBLIC_*` values as the build profile, so an update never ships with an empty Firebase config.

## In the app

`src/services/updates.ts` is the ONLY importer of `expo-updates` (the same rule as notifications and file system). It answers "disabled" in Expo Go and development builds, where the update API rejects, instead of throwing. Settings shows `AppUpdates` under the privacy link: "Built-in version · preview" or "Update 3f2a1c9 · 22 Dec 2026 · preview", and **Check for updates**. Downloading is silent; restarting asks first (a reload drops what the user has open): "up to date" is a toast, "restart now?" a dialog, per the lesson 32 recipe.

## The rules of thumb

| Change | Ship as |
|---|---|
| Screens, selectors, copy, styles, images | `eas update` |
| New native module, new permission, `app.json` plugin or icon change, SDK upgrade | New build (`npm run build:preview`); the fingerprint changes, so old builds are not offered the new JS |
| Firestore rules | `npm run rules:deploy`; neither builds nor updates carry them |

The privacy policy names the update service: the check sends the app's version, platform, channel and a random installation id, no records.

## Try it

1. `npm run build:preview` once (this build contains expo-updates).
2. Change a visible string, then `npm run update:preview -- "Test update"`.
3. Open the app, close it, open it again: the new string is there. Or Settings › Check for updates › Restart.

## Self-test

1. Why `fallbackToCacheTimeout: 0` rather than waiting a few seconds for the update on launch?
2. You add `expo-haptics` and run `eas update`. What happens on a phone with yesterday's build, and why is that good?
3. Why does `eas update` need `--environment` when the build already had the variables?
