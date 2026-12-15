# 28 · Release readiness: from Expo Go to an installable build

Files covered: `app.json`, `eas.json`, `.env.example`, `package.json` (`check`, `build:preview`), `scripts/make-notification-icon.js`, `assets/notification-icon.png`, `src/components/NotConfiguredScreen.tsx`, `src/navigation/RootNavigator.tsx`, `src/features/auth/useAuthListener.ts`

## What this lesson changes

Every lesson so far ran inside **Expo Go**. This one produces the first build of _your_ app: an APK made by EAS Build that installs on any Android phone, with no Play Store involved. No feature changes. What changes is everything a build reads that Expo Go ignored, plus one guard for the way a first build usually fails.

The lesson is in two halves: what the repo now contains (done for you), and the commands you run with your own Expo account (nobody else can).

## Expo Go hid half of app.json

Expo Go is a finished app. It has its own name, icon, splash screen, permissions and notification icon, and it merely _loads your JavaScript_ inside. So the values in `app.json` that describe the native shell were never exercised. A build is the first time they matter:

| Key                            | Before     | Now                                                     | Why                                                                                                                                                                                  |
| ------------------------------ | ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `userInterfaceStyle`           | `"dark"`   | `"light"`                                               | Left over from the navy theme. It decides the OS side of the UI: the date picker, permission dialogs, the keyboard's hint. Android needs `expo-system-ui` installed for it to apply. |
| splash                         | none       | `expo-splash-screen` plugin: logo at 200px on `#F2F5F0` | With no config the plugin draws a white screen. The page colour makes the splash dissolve into Home; `App.tsx` already holds it until the fonts load (lesson 26).                    |
| `expo-notifications`           | no options | `icon` + `color: #0B8A5F`                               | Android's small notification icon is a **silhouette**: it keeps only the alpha channel and tints it. Our icon is a full-colour painting, so it would show as a blank square.         |
| `adaptiveIcon.backgroundColor` | `#02370E`  | unchanged                                               | It matches the green of the icon painting. The hero green (`#0F3D2E`) looks right in the theme but would show a seam around the rounded square on launchers that mask it.            |

### A notification icon made from the logo

`scripts/make-notification-icon.js` crops the lamp and open book from `assets/logo.png`, keeps the bright pixels (pages, flame, glow) as white, lets the dark green fall to transparent, and writes a 96×96 PNG. Two thresholds give a soft ramp so the edges stay anti-aliased. It uses `jimp-compact`, which Expo's own icon generator ships, so nothing was installed. Run it once, commit the PNG, rerun only when the logo changes.

### See what the plugins will do without generating `android/`

```bash
npx expo config --type introspect --json
```

This evaluates every config plugin in memory and prints the resolved native config: the permissions the manifest will get, the splash and notification resources, the theme (`Theme.AppCompat.Light.NoActionBar`). It is how this lesson checked its work. Reading it beats guessing, and beats running `expo prebuild` just to look.

## Where the Firebase keys go

`EXPO_PUBLIC_*` values are inlined into the JavaScript bundle at build time. On your machine Expo CLI reads `.env` (you have seen `env: load .env` in the terminal). EAS Build runs on a server, and EAS CLI uploads the project **through git**: files in `.gitignore` are not sent, and `.env` is one of them, on purpose.

So the first build most people make has `undefined` where the API key should be. The symptom is not an error. The first Firebase call rejects inside the async block in `useAuthListener`; a rejection inside an effect is an unhandled promise, which the error boundary does not see, and the app sits on "Checking your session..." forever. On a phone, with no console, that is a miserable thing to debug.

Two changes turn the mystery into a sentence:

- `RootNavigator` checks `isFirebaseConfigured` (which `firebase.ts` has exported since lesson 05, unused until now) and renders `NotConfiguredScreen`, which names the fix for both the dev and the build case. The check comes **after** the hooks: hooks must run in the same order on every render.
- `useAuthListener` returns early for the same reason, so nothing throws into the void.

The real fix is **EAS environment variables**: one set per environment, matching the `environment` field each `eas.json` profile declares. One command pushes your local file to both environments you will build:

```bash
eas env:push --environment preview --environment production --path .env
eas env:list --environment preview     # check what landed
```

Visibility does not matter here. Lesson 05 said it already: these values ship inside every binary, and security comes from Firestore rules. `eas env:pull --environment preview` later writes a `.env.local`, which `.gitignore` already covers.

## eas.json, line by line

```json
"cli": { "version": ">= 18.0.1", "appVersionSource": "remote" }
```

`remote` means the Android `versionCode` lives on EAS, not in `app.json`. The first build asks you to initialise it; `preview` and `production` both have `autoIncrement: true`, so every build gets a higher `versionCode` and no two builds ever share one. (The preview profile did not have it at first: four builds went out as versionCode 1, and the phone could not tell them apart. See "When the install fails".)

```json
"preview": { "distribution": "internal", "environment": "preview", "android": { "buildType": "apk" } }
```

`internal` gives you an install link instead of a store upload, and an APK (not the default AAB) is what a phone can install from that link. `production` keeps the AAB, which only the Play Store accepts. `development` builds a dev client: Expo Go's job, but with every native module you add; you do not need it yet.

## The gate

```bash
npm run check     # typecheck, lint, tests, in that order
```

One script so there is one answer to "is it ready". A build takes ten to fifteen minutes of queue and compile; a type error takes two seconds. Run the gate first, every time.

## Build it

These need your Expo account, so they are yours to run:

```bash
npx eas login                   # once; eas whoami to check
eas env:push --environment preview --environment production --path .env
npm run check
npm run build:preview           # = eas build --profile preview --platform android
```

The first build asks two things. **Generate a new Android Keystore?** Say yes and let EAS keep it: that keystore signs every future build, including the Play Store ones, and a lost keystore means a new app listing. **Initialise the remote version?** Accept `1`.

When it finishes, the terminal prints a link (the same one is on expo.dev under Builds). Open it on the phone, download the APK, allow "install unknown apps" for the browser when asked, and install. On the emulator, `eas build:run -p android --latest` installs the newest build directly.

## The first-install checklist

Walk through this on a real phone, in order. Every line is something Expo Go could not show you.

1. Splash: logo centred on the pale page, then Home with no white flash in between.
2. Launcher icon: the lamp on green, rounded by the launcher, no seam.
3. Sign in; kill the app from recents; reopen: the session is restored (lesson 06).
4. Home shows skeletons, then data; fonts are Manrope everywhere, including the stack headers.
5. Add an expense: the keyboard opens on first tap and the amount field stays focused (lesson 26's Android rules, now on a real device).
6. Cross a budget cap: the notification shows the white lamp-and-book icon tinted green, not a grey square.
7. Set a recurring reminder for a minute ahead; lock the phone; the reminder arrives.
8. Aeroplane mode: the offline strip appears; kill and relaunch: lists come from the cache (lesson 23).
9. Reports → export CSV: the share sheet lists real apps (Expo Go's sheet lists Expo's).
10. Backup → restore from a file: the document picker opens.
11. Profile → photo → camera: the permission dialog shows your sentence from `app.json`.
12. Switch to a shared ledger and back (lesson 25).
13. Rotate the phone: nothing moves (`orientation: portrait`).
14. Sign out and back in.

Anything that fails here is a lesson 29 bug, not a reason to skip the list.

## When the install fails

Two failures on a OnePlus (Android 16) during this lesson, both reproduced on the emulator with `adb` so the guesses could stop:

- **"There was a problem parsing the package"** means the file on the phone is not the file EAS made. The phone showed 88.84 MB; the artifact is 88,874,949 bytes (88.87 MB). A copy cut 35 KB short fails on the emulator with `Failed to parse APK file`: the APK is signed as a whole (scheme v2), so a single missing byte breaks the signature and Android reports it as a parse error. Downloads opened from a notification before they finished, and files forwarded through chat apps, are the usual sources. Compare the size in the Files app with the artifact before anything else.
- **"Something went wrong / App not installed"** with a complete file means the package manager refused it. Stock Android (the emulator) accepts an update with the SAME `versionCode`; the OnePlus installer did not. That is why `preview` now has `autoIncrement: true`: every build is a real update. Uninstalling the old build first also works, and nothing is lost, because the data lives in Firestore.

When a phone only says "something went wrong", plug it in with USB debugging on and run `adb install the.apk`: the exact code (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`, `INSTALL_FAILED_VERSION_DOWNGRADE`, `INSTALL_FAILED_INSUFFICIENT_STORAGE`...) names the fix.

## What the Play Store will still ask for

A preview APK is for you and your testers. The store needs more: a privacy policy URL, an in-app way to **delete the account** (a Play policy for any app with sign-up; "Delete all data" in Data tools is not enough), the Data safety form, a production AAB and `eas submit`. That is lesson 29.

## Try it

1. Rename `.env` and run `npm run start:clear`: Expo Go shows `NotConfiguredScreen` instead of hanging. Rename it back.
2. Change `imageWidth` to 120 and build again; decide which splash you prefer.
3. `eas build:inspect --platform android --stage archive --output ./eas-archive` unpacks exactly what EAS would upload. Look for `.env`; it is not there. Delete the folder afterwards.
4. Lower `LOW` in the icon script to 80 and regenerate: the lotus outline appears in the silhouette. Decide whether it helps at 24dp.
