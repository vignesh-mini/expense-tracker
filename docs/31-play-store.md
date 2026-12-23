# 31 · Play Store: what Google asks of an app with sign-up

Files covered: `src/features/profile/accountDeletion.ts`, `profile/screens/DeleteAccountScreen.tsx`, `auth/authSlice.ts` (`deleteAccount`), `docs/privacy-policy.md`, `src/components/PrivacyLink.tsx`, `app.json` (`allowBackup`, `blockedPermissions`), `src/services/notifications.ts` (channels, permission status), `recurring/screens/*` (the permission prompt and the "notifications are off" strip), `components/ConnectivityBanner.tsx`, `eas.json` (`submit`), `.github/workflows/check.yml`, `store/listing.md`, `scripts/make-icons.js` (store assets), `CHANGELOG.md`

## What this lesson changes

Lesson 28 produced an APK you could hand to a friend. A store listing is a different contract: Google reviews the app against policies, and two of them are hard requirements for any app that creates accounts. This lesson is Phase C of the release audit (lesson 30): the things the store will refuse without, and the process around a release, so that version 1.0.1 is a routine and not a scramble.

## Account deletion, inside the app

Play's User Data policy: if users can create an account in the app, they must be able to delete it in the app, and there must be a web path to request deletion as well. "Delete all data" in Data tools was not enough; it emptied the ledger and kept the account.

Profile now has **Delete account**, which opens `DeleteAccountScreen`: what goes (with live counts of members and shared ledgers), what does not (files you exported, ledgers other people own), a "Back up first" link, a password field, a danger button, a confirm dialog. The LIST of what to erase is data first: `deletionPlan.ts` is a pure, tested function that turns `{ uid, email, memberships, householdMembers }` into path tuples, so "the email index entry only when there is an email" and "recurring rules before transactions, or the processor re-creates a due entry it sees missing" are unit tests, not emulator runs. `accountDeletion.ts` then walks the plan in an order that matters:

1. **Re-authenticate first.** Firebase refuses `deleteUser` without a recent sign-in, and a wrong password should fail before anything is touched.
2. **Untangle the household.** Leave every ledger shared with you, and remove every member of yours, so nobody is left with a "Shared ledger" row pointing at nothing.
3. **Delete the data** in batches: the five collections, the four settings documents, the legacy profile, the email index entry (the rules gained an `allow delete` for your own address).
4. **Delete the user.** The auth listener sees `null` and the app lands on Login, exactly as sign-out does.

Every step tolerates a missing document, so a retry after a dropped connection finishes the job instead of failing on what the first attempt already removed. Two details worth remembering: the delete batches wait for the SERVER (`deleteInBatches(refs, { waitForServer: true })`), because lesson 29's `queued` resolves after 2.5 s and a delete still in flight when `deleteUser` revokes the token would be refused; and a delete has no `request.resource`, so the emailIndex `allow write` rule could never permit one, hence the separate `allow delete` for the address's owner, with its own rules test.

## A privacy policy, hosted from the repo

The listing form has a required "Privacy policy URL" field, and the Data safety form links to it. `docs/privacy-policy.md` is that page: what the app stores (account, the records you type, household data, what stays on the phone), what it does not (location, contacts, analytics, ads), where it lives (Firebase, as a processor), who can see it (you and the members you add), how long, and how to delete it (in-app, or by email within 30 days). GitHub Pages publishes the `docs/` folder, so the URL is the repo's Pages address plus `privacy-policy.html`; `PrivacyLink` puts the same link under the sign-up card and at the foot of Settings, because the policy must be reachable before an account exists, not only after.

Writing it was also a check: every sentence had to be true of the code. "Not backed up to Google Drive" was not true until `allowBackup` was switched off (below).

## Permissions and backup, honestly

`npx expo config --type introspect --json` showed three permissions nothing uses: `SYSTEM_ALERT_WINDOW` (the dev menu's "draw over other apps", a special-access permission reviewers ask about) and both external-storage permissions (the document picker and the share sheet need neither). `android.blockedPermissions` removes them from the manifest.

`android.allowBackup` was `true`, the Android default: Auto Backup would have uploaded AsyncStorage, which holds the Firebase refresh token and the whole financial cache, to the user's Google Drive. The data lives in Firestore; a fresh install restores it by signing in. `allowBackup: false`.

## Reminders need permission

`POST_NOTIFICATIONS` is a runtime permission on Android 13+, and the only prompt was in the Budget screen; a user who never saved a budget had every reminder dropped silently. Now the recurring form asks when a non-paused rule is saved (every active rule reminds), saves regardless, and on a refusal offers "Open settings" (`Linking.openSettings()`); the Recurring screen re-reads the permission in a `useFocusEffect`, because the permission is the phone's state and changes behind the app's back, and shows "Notifications are off, reminders will not show" while it is denied and an active rule exists. `denied` means `canAskAgain === false`: the OS prompt is spent and only Settings can turn it back on. Reminders post on their own channel (`reminders`, "Due reminders"), so muting budget alerts does not mute due dates. The permission flow is exactly what reviewers test with a fresh install.

## Offline, said plainly

The Firebase JS SDK on React Native has no persistent Firestore cache, so a write made offline lives in memory until the connection returns; if Android kills the app first, it is gone, and the AsyncStorage cache even shows it once more on the next launch before the first server snapshot removes it. The strip used to say "syncs when you are back". It now says to keep the app open until it has reconnected. The full fix, an outbox persisted to disk and replayed on launch, is listed in lesson 30 for later; a finance app must not promise what it cannot keep.

## The listing and the process

- `store/listing.md` holds the title, descriptions, category, contact, the App content answers and the Data safety table, so the console is filled from one source. Two deliberate choices: the app _tracks_ loans and never _offers_ them (Google's personal-loan policy is strict in India, and "loan" stays out of the title), and the target audience is adults.
- `store/icon-512.png` and `store/feature-graphic.png` are generated by `scripts/make-icons.js` from the same emblem as the app icon. Screenshots are taken by hand from a demo ledger.
- `eas.json` → `submit.production.android` names the Play service-account JSON (gitignored) and the `internal` track. Mind the `android` level: written directly under `submit.production`, the keys make eas.json INVALID, and then every `eas` command (build, update, env) refuses to run, not just submit. Our first version had exactly that slip and nothing caught it, because no `eas` command ran between adding it and the pre-release check. `npx eas-cli env:list` (or any `eas` command) is a quick validity test. The first AAB is uploaded by hand in the console, which is also where Play App Signing is enrolled so the EAS key becomes the upload key; later releases are `eas submit -p android --latest`.
- `CHANGELOG.md` is where release notes come from, and the README's Release section is the short version of this lesson.
- `.github/workflows/check.yml` runs `npm run check`, `expo-doctor` and the rules tests on every push. A red badge means "do not build".
- The package name is the one thing that cannot change after the first upload. `com.vignesh_128.kanakuvazhakuvm` is what the preview builds used; decide before the production build.
- `expo-updates` is left out of 1.0 on purpose: every JS fix is a store release, which is simpler to learn with. Adding it later changes the native build, so it is a lesson of its own.

## Launch checklist

1. Republish `firestore.rules` (lesson 30 and the `emailIndex` delete rule from this lesson); verify your own email in Profile.
2. Enable GitHub Pages for the repo (Settings → Pages → Deploy from branch → `main`, folder `/docs`), open the policy URL, correct the contact email if needed.
3. ~~Decide the final `android.package`~~ Done: `com.kaasuplan.app` (see "Renaming before the first upload" below).
4. `npm run check:release`, `npm run test:rules`; bump `expo.version`, update `CHANGELOG.md`, commit.
5. `eas credentials -p android` → download the keystore into a password manager.
6. `eas build -p android --profile production` → AAB; `aapt2 dump badging` to confirm versionCode, targetSdk and the permission list.
7. Play Console: create the app, enrol Play App Signing, upload the AAB to Internal testing, add testers, read the pre-launch report.
8. App content: privacy policy URL, Data safety from `store/listing.md`, ads none, IARC rating, target audience 18+, Financial features none, App access with a test login.
9. Store listing: text from `store/listing.md`, the 512 icon, the feature graphic, at least two screenshots.
10. Internal → closed → production. Then create the service account, drop its JSON next to `eas.json` (gitignored) and let `eas submit` handle the next one.

## Renaming before the first upload

Just before submission the app was renamed from Kanaku Vazhaku to **KaasuPlan** ("kaasu" is Tamil for money). Before the first Play upload a rename is cheap; after it, the package name is permanent and the listing's history follows you. What changed and what deliberately did not:

- Changed: `expo.name` (the label under the icon), `scheme` (`kaasuplan://`), `android.package` (`com.kaasuplan.app`), the permission sentences, every user-visible string in both dictionaries, the privacy policy, the store listing, and the backup and CSV FILE names. The login wordmark, a painted PNG of the old name, became live text (`AuthHeader`).
- Kept: `slug` (it names the EAS project behind `projectId`; rename it on expo.dev if ever), `BACKUP_APP = 'kanaku-vazhaku'` inside backup files (or every backup made before the rename would be refused as "not a backup"), the `kanaku:*` AsyncStorage keys (renaming them would throw away the offline cache and the last ledger choice on update), and the test-only Firebase project id. Identifiers that users never see are part of the DATA, not the brand.
- The emblem, redrawn. The old one was a designer's painting with "Kanaku Vazhaku" and a KV monogram in it. The new one is DRAWN in code, `scripts/make-emblem.js`: an SVG of a gold rupee coin ("kaasu"), three white rising bars and a gold arrow ("plan") on the same navy-to-blue tile, rendered by sharp to the same 1254 px `assets/emblem.png` that make-icons already cut everything from. `npm run icons` runs both. Three choices worth noticing:
  - **No words on the icon.** At launcher size the name is a smudge; it lives in the wordmark instead (live text on the login screen, Manrope rendered by sharp's Pango in the feature graphic).
  - **Warm on cold, on purpose.** make-icons lifts silhouettes by warmth, so everything in the mark is gold or white on blue, and the rupee sign is drawn in navy so it stays a HOLE in the monochrome and notification icons.
  - **The adaptive foreground is the mark, not the tile.** Android already draws the background layer (the ground), so putting the whole rounded emblem on top read as a tile inside a tile. The foreground is now the mark lifted off its tile, in colour, at 48% so the arrow tip clears a circular mask.
- A new package is a new app to Android: a preview APK of `com.kaasuplan.app` installs NEXT TO the old one instead of updating it. Uninstall the old build after checking the new one signs in.

## Try it

1. Create a throwaway account, add a few records, share a ledger with it from your main account, then delete the throwaway account from its Profile. Check in the Firebase console that the user, its documents and the membership entries are all gone, and that your household no longer lists it.
2. Deny the notification permission on a fresh install, save a rule with a reminder, and watch the Recurring screen explain itself.
3. Run `npx expo config --type introspect --json` and find the three `tools:node="remove"` entries that `blockedPermissions` added.
