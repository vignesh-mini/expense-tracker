# 36. App lock

A finance app on a phone that gets handed around (to a child for a game, to a friend to show a photo) should not open straight onto the balance. Settings › App › **App lock** makes KaasuPlan ask for the fingerprint, face or phone PIN when it opens, and again after 30 seconds away.

## The phone does the checking

`expo-local-authentication` (SDK 58, included in Expo Go) asks the PHONE to confirm its owner. The app never receives a fingerprint, a face or a PIN: `authenticateAsync` resolves `{ success: true }` or `{ success: false, error }`, nothing more. That is what lets the privacy policy say biometric data never leaves the device, and the Data safety form answer "not collected".

`src/services/biometrics.ts` is the only importer, as with every native module here. It exposes two functions:

- `lockSupport()` reads `getEnrolledLevelAsync()`. Only `SecurityLevel.NONE` (no screen lock at all) blocks App lock. A phone with just a PIN (`SECRET`) still works, because `disableDeviceFallback` stays false and the prompt offers the PIN. Checking `hasHardwareAsync()` instead would have turned away every phone without a fingerprint reader for no reason.
- `unlockWithDevice(prompt, cancel)` maps the result to `'unlocked' | 'cancelled' | 'failed'`. A cancel and a failure look different to the user: a cancel shows nothing, a failure shows "Not recognised. Try again."

The config plugin in `app.json` only sets the iOS Face ID text (`faceIDPermission`). On Android the library's manifest adds `USE_BIOMETRIC`, a normal permission with no runtime dialog. It is a NATIVE change, so App lock ships in a new build, not an OTA update.

## When to lock: a pure rule

`features/appLock/lockPolicy.ts` holds the decision, tested without a phone:

```ts
shouldLockOnReturn({ enabled, backgroundedAt, now }); // now - backgroundedAt >= LOCK_AFTER_MS (30 s)
```

Why a grace period: the app goes to the background BY ITSELF whenever it opens the photo picker, the share sheet, the backup file picker or, on some phones, the PIN screen. Locking on every one of those would ask for a fingerprint right after the user picked a photo.

Why only `'background'`: iOS reports `'inactive'` while the Face ID sheet or the notification shade covers the app. Counting that as leaving would lock the app because the user was unlocking it. For the Android PIN screen, which does background the app, the service keeps an `isPrompting()` flag that the gate checks.

## State, and who unlocks

`appLockSlice` holds two booleans, `enabled` and `locked`. It is device-local like the language: saved in AsyncStorage (`appLockService.ts`, key `app.lock`), not reset on sign-out, never in Firestore, because a lock is about who holds THIS phone.

- `appLockLoaded(true)` at launch starts LOCKED. `App.tsx` reads the switch with the language while the splash is still up, so a locked app never paints a frame of the ledger first.
- `signIn.fulfilled` / `signUp.fulfilled` unlock: typing the password is a stronger check than a fingerprint, so asking again would be asking twice. The slice listens to those thunks and NOT to `userChanged`, which also fires when Firebase restores a saved session at launch, the exact case the lock exists for.
- `setAppLock(dispatch, on)` is the one way to flip the switch, like `applyLanguage`. Settings runs the phone's prompt BEFORE flipping it in both directions: turning it on proves the prompt works on this phone, and turning it off should not be one tap for whoever picked the phone up.

## A cover, not a screen

`AppLockGate` wraps the navigator in `App.tsx` and draws `LockScreen` ON TOP of it. Nothing underneath unmounts, so after unlocking the user is exactly where they were: the half-typed expense, the scroll position, the open form. A lock implemented as a navigator branch (like the Login switch) would throw all of that away.

The lock screen is the hero surface (white text is allowed there), opens the prompt once by itself, and offers **Unlock** to try again and **Sign out instead** for a broken sensor. It never reopens the prompt on its own after a cancel; a prompt that keeps coming back traps the user.

The gate shows the cover only for a signed-in user. On Login there is nothing to hide.

## What it does not do

- The Android recent-apps screen still shows the last screen of the app. Hiding it takes `FLAG_SECURE`, which also blocks screenshots (and the user's own screenshots of a report); left out on purpose.
- It is not encryption. The offline cache is readable by anyone with root on the phone, as before. App lock is about the person holding the phone, not about a stolen and unlocked one.

## Testing

- `lockPolicy.test.ts`: the grace boundary, the off switch, and the slice (starts locked, only locks while enabled, a password sign-in unlocks).
- `AppLockGate.test.tsx` (RNTL, lesson 33): mocks ONLY `services/biometrics` and checks the cover asks at once, disappears on a pass with the content still underneath, stays after a cancel and asks again from Unlock, and says "Not recognised" after a failure.
- On the phone: Expo Go works on Android. Face ID on iOS needs a development build.

## Self-test

1. Why does App lock accept a phone with only a PIN, and which option makes that work?
2. What would break if the slice unlocked on `userChanged` instead of `signIn.fulfilled`?
3. Why is the lock screen drawn over the navigator instead of being a route?
