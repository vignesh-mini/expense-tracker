# 28 · Release readiness: from Expo Go to an installable build

Files covered: `app.json`, `eas.json`, `.env.example`, `package.json` (`check`, `build:preview`), `scripts/make-notification-icon.js`, `assets/notification-icon.png`, `src/components/NotConfiguredScreen.tsx`, `src/navigation/RootNavigator.tsx`, `src/features/auth/useAuthListener.ts`

## What this lesson changes

Every lesson so far ran inside **Expo Go**. This one produces the first build of _your_ app: an APK made by EAS Build that installs on any Android phone, with no Play Store involved. No feature changes. What changes is everything a build reads that Expo Go ignored, plus one guard for the way a first build usually fails.

The lesson is in two halves: what the repo now contains (done for you), and the commands you run with your own Expo account (nobody else can).

## Expo Go hid half of app.json

Expo Go is a finished app. It has its own name, icon, splash screen, permissions and notification icon, and it merely _loads your JavaScript_ inside. So the values in `app.json` that describe the native shell were never exercised. A build is the first time they matter:

| Key                  | Before     | Now                                                          | Why                                                                                                                                                                                            |
| -------------------- | ---------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `userInterfaceStyle` | `"dark"`   | `"light"`                                                    | Left over from the navy theme. It decides the OS side of the UI: the date picker, permission dialogs, the keyboard's hint. Android needs `expo-system-ui` installed for it to apply.           |
| splash               | none       | `expo-splash-screen` plugin: the glyph at 200px on `#F2F5F0` | With no config the plugin draws a white screen. The page colour makes the splash dissolve into Home; `App.tsx` already holds it until the fonts load (lesson 26).                              |
| `expo-notifications` | no options | `icon` + `color: #0B8A5F`                                    | Android's small notification icon is a **silhouette**: it keeps only the alpha channel and tints it. A full-colour icon would show as a blank square, so the script below renders a white one. |
| `adaptiveIcon`       | one colour | `foregroundImage` + `backgroundImage` + `monochromeImage`    | Three layers: the glyph, the green tile, and a white silhouette for Android 13+ themed icons. Launchers mask the result to a circle or a squircle, so the glyph keeps to the centre 66%.       |

### The icon set, from one drawing

The painted logo (lamp, book, lotus and the name) is lovely at 512px and mud at 48px, which is the size a launcher actually shows; the first preview build made that plain. Modern icons are one bold shape on a simple ground, so the icon is now the lamp and the open book alone, on a deep green tile with the auth header's faint rings. The wordmark stays on the auth screen, where there is room to read it.

The icon is **drawn as SVG inside `scripts/make-icons.js`** and rendered with `sharp` (a dev dependency; librsvg inside) to every PNG the app needs: `icon.png`, the three adaptive layers, `splash-icon.png`, `notification-icon.png` (96px, white) and `favicon.png`, plus `assets/icon.svg` for anyone who wants to open the drawing in a design tool. One `glyph(scale, mono)` function draws the shape; the full icon grows it a little, the adaptive foreground keeps it inside the safe zone, and the monochrome and notification variants ask for a white silhouette. Change the drawing, run `node scripts/make-icons.js`, commit the PNGs. Expo reads the PNGs and never the script, so nothing changes at build time.

**Later: the Growth Emblem.** The lamp-and-book glyph was replaced by the designer's emblem, `assets/emblem.png` (the KV monogram with a rising arrow and the name, on a navy-to-blue tile). The script now cuts the set from that one PNG instead of drawing it: the emblem has black rounded corners and no alpha, so it is masked to its own tile first (radius measured from where the black ends on the diagonal); `icon.png` fills the corners with the navy ground; the adaptive foreground and the splash use the emblem at 60% so the "Vazhaku" line clears a circular mask; the background layer is a navy-to-blue gradient (and `adaptiveIcon.backgroundColor` became `#04234A`). A painting has no silhouette to draw, so the monochrome and notification icons are **lifted** from it: the white and gold letters are warm (red high, blue no higher than red) and the ground is blue, so "warmth" becomes the alpha channel. `assets/icon.svg` is gone; the emblem is the master now. The name in the emblem is small at launcher size, but the KV mark carries it.

Before any of it reached `app.json`, a preview sheet (also made with sharp) showed the icon as a launcher would: at 300px, masked to a circle and a squircle, themed on a dark circle, at 96px and at 48px. Judge an icon at the size people see it, not at 1024.

### See what the plugins will do without generating `android/`

```bash
npx expo config --type introspect --json
```

This evaluates every config plugin in memory and prints the resolved native config: the permissions the manifest will get, the splash and notification resources, the theme (`Theme.AppCompat.Light.NoActionBar`). It is how this lesson checked its work. Reading it beats guessing, and beats running `expo prebuild` just to look.

## Where the Firebase keys go

`EXPO_PUBLIC_*` values are inlined into the JavaScript bundle at build time. On your machine Expo CLI reads `.env` (you have seen `env: load .env` in the terminal). EAS Build runs on a server, and EAS CLI uploads the project **through git**: files in `.gitignore` are not sent, and `.env` is one of them, on purpose.

So the first build most people make has `undefined` where the API key should be. The symptom is not an error. The first Firebase call rejects inside the async block in `useAuthListener`; a rejection inside an effect is an unhandled promise, which the error boundary does not see, and the app sits on "Checking your session..." forever. On a phone, with no console, that is a miserable thing to debug.

Two changes turn the mystery into a sentence:

- `App.tsx` has rendered `SetupRequiredScreen` whenever `isFirebaseConfigured` is false since lesson 05; it now also names the EAS fix. (This lesson first added a second screen for the same job inside `RootNavigator`; the release audit of lesson 30 found it unreachable, because `App.tsx` returns first, and it was removed. One job, one screen.)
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
2. Launcher icon: the lamp and book on green, masked by the launcher, no seam; on Android 13+ with "Themed icons" on, a white silhouette on the wallpaper tint.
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

1. Rename `.env` and run `npm run start:clear`: Expo Go shows `SetupRequiredScreen` instead of hanging. Rename it back.
2. Change `imageWidth` to 120 and build again; decide which splash you prefer.
3. `eas build:inspect --platform android --stage archive --output ./eas-archive` unpacks exactly what EAS would upload. Look for `.env`; it is not there. Delete the folder afterwards.
4. Lower `LOW` in the icon script to 80 and regenerate: the lotus outline appears in the silhouette. Decide whether it helps at 24dp.
