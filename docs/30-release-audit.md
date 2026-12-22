# 30 · Release audit: what three reviewers found before the store

Date: 18 Dec 2026, at commit `03e63a9`. Three read-only reviewers (UI/UX, code and data flow, release and Play Store) each read the whole app; every finding below was checked against the code before it was written down. Nothing was changed by the audit itself. Tick the boxes as fixes land; each fix gets its note in the lesson it belongs to.

## Automated checks, as found

- [x] `npm run typecheck` FAILS: `src/navigation/FloatingTabBar.tsx` reads `colors.glassFill` and `colors.glassBorder`, which the theme no longer has (the merge `b60dc74` kept the tab bar from one branch and the theme from the other). The gate is red, so an EAS build would fail too.
- [x] `expo-doctor`: `node_modules` drifted from the lockfile (`expo` 58.1.3 installed vs 58.1.4 locked, same for `expo-notifications` and `jest-expo`). `npm ci` fixes it; add `expo-doctor` to `npm run check`.
- [x] Dependencies: `expo-linear-gradient` is installed and autolinked but imported nowhere (Gradient is a plain View since lesson 27). `jest`, `jest-expo`, `@types/jest`, `prettier`, `eslint-config-prettier`, `eslint-plugin-prettier` sit in `dependencies` instead of `devDependencies`.
- [x] Docs: `docs/00-start-here.md` starts with a stray table row above the heading; `README.md` lists no lesson 29 and still says "dark navy theme"; the project map predates lessons 20–28.
- [x] Two screens do one job: `App.tsx` already renders `SetupRequiredScreen` when Firebase is not configured, so lesson 28's `NotConfiguredScreen` in `RootNavigator` is unreachable. Keep one.

## Blockers for a Play Store listing

- [x] **B1. No in-app account deletion.** Play's User Data policy requires it for any app with sign-up; "Delete all data" in Data tools is not enough, and a web URL for deletion requests must be declared too. Flow: Profile → "Delete account" → confirm with password → `reauthenticateWithCredential` → wipe the user's tree client-side (the five collections in 400-batches, the four settings docs, `profiles/{uid}`, leave every household, remove every member) → `deleteUser`.
- [x] **B2. No privacy policy.** No URL, no file. Needed for the listing and the Data safety form. Write it (email, name, optional photo, user-entered financial records, household sharing, Firebase as processor, retention, deletion, contact), host it on GitHub Pages, link it from Sign-up, the Settings footer and the listing.
- [x] **B3. The typecheck failure above.** Trivial, but it blocks everything.

## High

- [x] **H1. `profiles` is a public user directory.** `firestore.rules` grants `read` (get AND list) on `profiles/{uid}` to any signed-in user; sign-up is open, so one `getDocs(collection('profiles'))` dumps every email and name. The app only needs "find the uid for this email". Fix: a lookup collection keyed by normalised email (`emailIndex/{email} → { uid, displayName }`) with `allow get` only and `allow list: if false`; `profiles/{uid}` becomes owner-only.
- [x] **H2. Profile email can be spoofed into an invite.** The rules let a user write any `email` into their own profile, nothing calls `sendEmailVerification`, and the lookup is `limit(1)` on an unordered query. Whoever claims a victim's address first receives every household that invites it. Fix: rule `request.resource.data.email == request.auth.token.email.lower()`, send the verification mail after sign-up, show "verified" on Profile, require it before an invite resolves.
- [x] **H3. A household member can overwrite the owner's profile photo.** `users/{uid}/settings/{docId}` allows member writes for every doc except `household`, and the photo lives in `settings/profile`. Fix: members may write only `budget` and `categories`.
- [x] **H4. Reminders never fire on Android 13+ unless the user once saved a budget.** `POST_NOTIFICATIONS` is a runtime permission and the only request lives in `BudgetScreen`; `scheduleReminder` returns silently when denied. Fix: request when a rule with a reminder is saved; show "Notifications are off — Open settings" on the Recurring screen when denied; give reminders their own channel (everything posts on `budget-alerts` today, so muting one mutes the other).
- [x] **H5. Offline saves can be lost while the strip says "syncs when you are back".** The Firebase JS SDK has a memory-only Firestore cache on React Native; `queued` resolves after 2.5 s; if Android kills the app before it reconnects, the write is gone, and the AsyncStorage cache even shows the entry once more on the next launch before the first server snapshot removes it. Fix (smallest honest step): copy that says "keep the app open until it syncs" plus an unsynced badge from `SnapshotMetadata.hasPendingWrites`; the full fix is an AsyncStorage outbox replayed on launch (every write is `setDoc` by id, so replay is idempotent).
- [x] **H6. FlowChart draws "spent" and "set aside" in the same colour.** `colors.primary` and `colors.success` are both `#0B8A5F`, so the stacked bar has two identical segments and the legend two identical swatches, while CashFlowCard on the same screen uses danger for spent and `setAside` amber. Fix: spent → `danger`, set aside → `setAside`, income outline → `primary`.
- [x] **H7. Expenses tab flashes "₹0.00 / 0 transactions" on first load.** The hero summary renders unconditionally; only the list gets `SkeletonRows`, and `isFirstLoad` is re-derived by hand instead of `selectExpensesLoading`. Budget has the same gap (`selectBudgetStatus` only, while it reads expense totals).
- [x] **H8. Writes built from a `cached` slice can erase data.** `addCustomCategory` writes the whole array back with `setDoc` from `state.categories.items`; Data tools delete "all" from possibly cached lists; `planImport` runs against possibly cached items. `loadingSelectors` treats `cached` as loaded, and AGENTS says `cached` must not be acted on. Fix: these thunks reject with "Still syncing, try again" unless the slice is `succeeded`; categories move to `updateDoc` + `arrayUnion`.
- [x] **H9. OS reminder rescheduling race.** `useRecurringProcessor` awaits `cancelAllReminders()` then schedules in a loop but checks `cancelled` once, before the loop; a newer run's cancel-all can land mid-loop, after which the older run keeps scheduling its stale set. Fix: check `cancelled` after every `await`.
- [x] **H10. Household name overwritten on a tap-in/tap-out.** `HouseholdScreen` seeds `name` with `useState` on the first render, which happens while the household doc is still loading, so the default name wins; `onBlur={onRename}` then renames the real household. Fix: mount the form only after `householdStatus === 'succeeded'`.
- [x] **H11. Selected goal colour is invisible.** The selected swatch is a 3px white ring on the pale page, and its accessibility label is a hex code. Fix: ink ring plus a white check inside the disc; name the colours.

## Medium

- [x] M1. Failed subscriptions are invisible: `loadingSelectors` treats `failed` as loaded, so permission-denied or a network failure shows zeros and empty states everywhere except the Expenses list. One `selectAnyLiveError` + a banner under the connectivity strip.
- [ ] M2. Implicit ledger fallback (owner removed me) switches `selectLedgerUid` without `ledgerSwitched`, so slices keep the household's rows and the cache writer can store them under my own uid. Dispatch `ledgerSwitched(null)` when the active choice disappears from memberships; persist the resolved uid, not the raw choice.
- [x] M3. `orderBy('createdAt')` hides any document without that field, and restore writes records verbatim (a partial backup record is written but never shown). Default `createdAt` on restore; drop the server `orderBy` and sort in the selector (expenses already do).
- [x] M4. Float equality decides "done" and "settled" (`remaining === 0` in goals and loans; raw float sums). Round money sums to 2 dp in the pure modules.
- [x] M5. `processRecurring.fulfilled` patches `items` with `Object.assign`, and three household thunks set `state.household` from their payload: both break the two-writers rule and would leave a rejected late write in place until the next snapshot. Delete the patches.
- [x] M6. Budget alerts fire spuriously after a ledger switch because `lastSeen` survives it. Reset it when `selectLedgerUid` changes.
- [x] M7. Household rename/add/remove write the whole document from Redux state (`batch.set`), so a concurrent "Leave" gets undone. Use `updateDoc` with `arrayUnion`/`arrayRemove` and dotted `memberDetails.<uid>` fields.
- [x] M8. `android:allowBackup` is true: Android Auto Backup uploads AsyncStorage, i.e. the Firebase refresh token and the whole financial cache. Set `android.allowBackup: false`.
- [x] M9. Permissions nobody uses: `SYSTEM_ALERT_WINDOW`, `READ/WRITE_EXTERNAL_STORAGE`. Add them to `android.blockedPermissions`. Check the built AAB for `uses-feature android.hardware.camera` without `required="false"` (it would hide the app from camera-less devices).
- [ ] M10. The package name `com.vignesh_128.kanakuvazhakuvm` is permanent after the first Play upload. Decide now.
- [x] M11. Rules are deployed by hand and nothing tests them. Add `firebase.json`, `firebase deploy --only firestore:rules` to the release checklist, rule tests with `@firebase/rules-unit-testing`; tighten the membership index (anyone can make a "Shared ledger" row appear in anyone's app) and `leavingOnly` (the leaver may rewrite everyone's `memberDetails`).
- [ ] M12. No crash reporting and no global JS error handler; `ErrorBoundary` only catches render errors and `console.warn`s. `@sentry/react-native` has an Expo config plugin; optional for a learning app, expected for a store app.
- [x] M13. Unsaved-changes guard covers only the two expense forms, and its dirty check ignores category, date, account and goal. Wire `useUnsavedGuard` into the recurring, loan, goal and account forms; compare the whole input.
- [x] M14. Add and Delete have four recipes: Expenses FAB + an unexplained mini FAB; Accounts/Loans/Recurring/Goals put Add AFTER the list (scroll to the end with 8+ rows); Delete is a small chip on one form and a full-width button on four. Pick one of each (headerRight Add like LoanDetail; small danger chip "Delete").
- [x] M15. Three list-row recipes (bordered `radius.lg` rows vs borderless shadowed cards vs edge-highlight rows). One `ListRow`.
- [x] M16. `returnKeyType="next"` without `onSubmitEditing` on Login, SignUp, Recurring, Loan and Goal forms: "Next" dismisses the keyboard. Add refs and focus the next field (AddMultipleExpenses shows the pattern).
- [x] M17. Touch targets under 44px without `hitSlop`: category dropdown pill and chips, method chips, remind chips, account/goal picker chips, goal swatches, new-category icon tiles, the opening-balance sign toggle.
- [x] M18. iOS modal forms (`presentation: 'modal'`) have no visible close button, and the swipe-down is intercepted while dirty. Add a `headerLeft` close.
- [x] M19. Busy states missing on Household Remove / Leave (double tap = two requests); rename on blur gives no feedback.
- [x] M20. The Expenses title sits 16px higher than the other tabs (`padded={false}` + `paddingTop: 10`); the next-month arrow is never disabled there while Insights disables it on the current month.
- [x] M21. Home's hero is not a door (only the empty-state chip navigates), and Loans is reachable only from Settings or a due row.
- [x] M22. Play listing: write the description as "track loans you have taken or given", keep "loan" out of the title, declare no financial features, target audience 18+, supply a test login under App access.
- [x] M23. Submission: `submit.production` is empty; create the Play service account (JSON gitignored: add `play-service-account*.json`), download the EAS keystore once into a password manager, enrol in Play App Signing on the first upload.
- [x] M24. No CI: `.github/workflows/check.yml` running `npm ci`, `npm run check`, `npx expo-doctor`.

## Low

- [x] L1. Bulk deletes in accounts/recurring/loans/goals services are one `writeBatch` with no 500-op cap (expenses chunk correctly).
- [ ] L2. Writes that bypass `queued` spin forever offline: profile photo, restore, household writes. Wrap the photo; say "needs a connection" for the rest.
- [x] L3. A write rejected after the 2.5 s wait vanishes without feedback (lesson 29's "still open"). Route the late rejection to `notificationAdded({ tone: 'danger' })`.
- [x] L4. Quadratic grouping (`map.set(k, [...(map.get(k) ?? []), item])`) in loans/goals selectors and the import parser.
- [x] L5. Inline `renderItem` in NotificationsScreen defeats the row's `memo`.
- [x] L6. Expenses list re-sums per-section totals after filtering inside the screen; move "filter then total" into a tested pure function.
- [ ] L7. Rule loops are bounded by `MAX_OCCURRENCES`, not dates, and `planProcessing` re-walks from the rule's start on every snapshot.
- [x] L8. `notificationsLoaded` replaces the tray, dropping a notification raised before the load finished.
- [ ] L9. Accessibility: a few Pressables without roles (Back to this month, clear search, Remove), the sign toggle reads "−"/"+", no `maxFontSizeMultiplier` anywhere (hero amounts and the tab pill clip at 200% font size).
- [ ] L10. Font sizes re-typed instead of `type.*` (Accounts/LoanDetail balance, Profile name, DialogCard, EmptyState, Reports, Home badge); signs and arrows hand-built outside `utils/format.ts`.
- [x] L11. Wording drift: "Spent / Income / Transfers" chips vs "Expense / Income / Transfer" segments; "Recurring & reminders" row vs "Recurring" title.
- [x] L12. `AccountPicker` always shows the Credit cards strip, even for "Received into"; ImportExpenses wraps it in a Card with a second title.
- [x] L13. `fontFamily: 'monospace'` in ImportExpenses and ErrorBoundary is not an iOS family; FlowChart labels are SVG text in the system font with a guessed tooltip width.
- [x] L14. Loan form lacks `autoFocus`; Settings section headers show a bare count.
- [x] L15. Export/backup files in `Paths.cache` are never deleted after sharing.
- [x] L16. No `expo-updates`: every JS fix is a store release. Decide before 1.0 (adding it changes the native build). Done in lesson 34: fingerprint runtime version, preview/production channels, Settings "Check for updates".
- [x] L17. Store assets missing: 512px icon under 1 MB, 1024×500 feature graphic, screenshots; extend `make-icons.js`.
- [x] L18. Versioning and changelog: `version` lives in `app.json` and `package.json`; no `CHANGELOG.md`; no release section in the README.
- [ ] L19. The deep-link scheme is registered but `NavigationContainer` has no `linking`.
- [ ] L20. Session details to confirm in the Firebase console: email enumeration protection on, reset-email template, API key restricted by API.

## Test gaps in the pure modules

`schedule.ts` (`addDays`, `daysBetween` across DST, `lastDueOnOrBefore`, the occurrence cutoff, future `startDate`, `endDate` reached); `loans/math.ts` (`accrue` with a payment before `startDate`, two payments on one day, `instalmentsLeft` at zero balance) and `loans/emiRule.ts` (no test at all); `goals/math.ts` (`targetAmount = 0`, closed goal with a date, past date); `utils/format.ts` (`toISODate`, `datesOfMonth`, `formatCompact`, `formatDayHeading`, `currencySymbol`, the `formatCurrency` fallback); `backup.ts` (`backupFileName`, bad `categoryLimits`, version 0); `cacheCodec.ts` (missing list, `budget: null`, `failed` status); `trends.ts` (partial lookback, transactions outside the window); `ledger.ts` (`membershipsStatus === 'failed'`); `firebaseErrors.toErrorMessage`.

## What a first-time user or a reviewer notices

1. The tab bar has icons only: Insights vs Settings is a guess. Labels, at least under the active tile.
2. A fresh account's Home says "No transactions yet" with no door; the hero has an "Add your accounts" chip, Recent should have "Add your first expense".
3. Saves give no feedback: the sheet just pops. A one-line toast ("Expense added · ₹140").
4. The hero amount shows raw digits while typing; live grouping (12,500) would match every other amount.
5. Success dialogs after Import / Restore / rename need an OK tap; an inline banner is lighter.
6. No onboarding: a one-screen "add an account → log an expense → set a budget" checklist on the first Home.

## Fix plan

- **Phase A, code and hygiene (no product decisions):** B3, the automated-check items, H6, H7, H8, H9, H10, H11, M1, M3, M4, M5, M6, M13, M16, M17, M20, L1, L4, L5, L8, L12, L14, L15, the docs fixes.
- **Phase B, security rules (republish afterwards):** H1, H2, H3, M7, M11.
- **Phase C, Play requirements (lesson 31):** B1, B2, H4, H5, M8, M9, M10, M22, M23, M24, L16, L17, L18.
- **Phase D, UX consistency:** M14, M15, M18, M19, M21, L6, L9, L10, L11, L13, the first-time-user list.

## Phase A, done (18 Dec 2026)

Twenty-seven items, no product decisions. The lessons behind them, one line each:

- **Builds break at merges, not at edits.** The tab bar kept one branch's translucent pill and lost the other branch's tokens; `npm run check` is the merge gate too. The pill is opaque white for good (lesson 27 note).
- **One job, one screen.** `App.tsx` already showed `SetupRequiredScreen` for a missing config; lesson 28's second screen was unreachable and is gone. The kept one now names the EAS fix.
- **A write BUILT FROM a list must use the list the server confirmed.** `requireSynced(status, what)` in `loadingSelectors.ts` throws "Still syncing…" while a slice is `cached`; the category, delete-all, import and restore paths call it. Categories append with `arrayUnion` inside a merge-set, so two devices never overwrite each other's array.
- **Every money SUM goes through `round2`** (`utils/money.ts`): 0.02 + 64.07 + 35.91 is 99.99999999999999 in floats, so a reached goal sat at 99% and a balanced month showed a negative "left".
- **A query ordered by a field drops documents without it.** Subscriptions fetch the collection and sort with `sortByCreatedAt` (`utils/order.ts`, id tie-break = Firestore's own); restore defaults a missing `createdAt`.
- **Re-check `cancelled` after every await**, not once before the loop, or a newer run's cancel-all is followed by the older run's stale schedules.
- **Two writers per list, no exceptions.** The `processRecurring` payload patch and the household thunks' `state.household = payload` are gone; latency compensation already shows the local write.
- **Tag remembered state with the ledger it came from** (`useBudgetAlerts`), or another household's caps read as an escalation of yours.
- **Bulk deletes chunk at 400** through one `deleteInBatches` (`services/firestoreBatch.ts`); Firestore rejects a batch over 500.
- **Get the bucket once and push**; `map.set(k, [...(map.get(k) ?? []), item])` is quadratic.
- **The tray load MERGES** with notifications already in the store (`notifications/tray.ts`, tested).
- **The export file dies in a `finally`** after the share sheet copied it; it is the whole ledger in plain text.
- **`failed` must not look like an empty ledger.** `selectAnyLiveError` plus a danger strip in `ConnectivityBanner`; offline wins because it usually explains the failure.
- **A late-rejected write reaches the bell.** `writes.ts` exposes `setLateWriteHandler`; the store installs one that raises a danger notification (lesson 29's "still open" item, closed).
- **Compare the WHOLE draft.** `useUnsavedDraft(draft)` snapshots the form state on first render; every Add/Edit form asks before Back while any field differs, and Save/Delete call `release()` first.
- **`returnKeyType="next"` does nothing by itself**: a ref on the next field, `onSubmitEditing`, and `submitBehavior="submit"` so the keyboard stays up.
- **Chips reach 44px with `hitSlop`**, but overlapping slops resolve to the later sibling, so row gaps must be at least the two slops added together.
- **Never seed a form's `useState` from a slice that may still be loading**: Household's name form mounts only once the status is `succeeded`, and Remove/Leave/rename hold a `busy` id.
- **A selection ring must contrast with the PAGE**: goal colours use an ink ring plus a white check, and each colour has a name for the screen reader.
- **The empty Credit cards strip is opt-out** (`showCards={false}` on income forms); a picker with its own label never sits under a Card title that repeats it.
- **`memo` on a row only pays when `renderItem` is stable** (Notifications).
- **Skeleton the hero too** (Expenses, Budget): a "₹0.00" flash is still a flash. The Expenses title now sits at the same offset as the other tabs and the next-month arrow disables on the current month.
- **FlowChart draws spent in red and set-aside in amber**, the same language as the cash-flow card; `primary` and `success` are the same green on purpose, which is exactly why a chart cannot use them as two series.
- **Hygiene**: tooling packages in `devDependencies`, `expo-linear-gradient` removed, `npm ci` to match the lockfile, `npm run check:release` adds `expo-doctor` and `expo install --check`.

Still in Phase A's "flagged, not done": `accounts/balances.ts` running sums are not rounded (display only, no equality checks); there is no custom-category delete, so no `arrayRemove` path exists yet.

## Phase B, done (18 Dec 2026): the security rules

Five findings, one theme: a rule that reads naturally can still be too wide. **Republish `firestore.rules`** after pulling this (console paste, or `npm run rules:deploy` after `npx firebase login`); until then invites answer "No verified account" and Leave answers permission-denied.

- **`profiles` was a directory of every user.** `allow read` means get AND list, and sign-up is open, so one query returned every email in the app. The lookup is now `emailIndex/{email}`: one document per address, `allow get` for a signed-in user, `allow list: if false`. Finding a person is a single `getDoc` by id (`householdService.findProfileByEmail`); nobody can enumerate.
- **An unverified account could claim someone else's email.** The index is written only when `request.auth.token.email_verified == true`, under the token's own address, with the writer's own uid. Sign-up now sends the verification mail; Profile shows "Verify your email" with "Send link" and "I've verified" (the app cannot see the link being tapped, so `refreshUser` reloads the account and forces a token refresh, which is what the rules read). Existing users verify once; the index fills in on their next sign-in.
- **A member could overwrite the owner's profile photo.** Member writes under `settings/` are limited to `budget` and `categories`.
- **Whole-document writes from Redux state.** `addMember`, `removeMember` and `renameHousehold` now touch only their fields (`arrayUnion`, `arrayRemove`, `deleteField`, dotted `memberDetails.<uid>`, `merge`), so a Leave and a rename at the same moment both survive; the thunks resolve nothing and the snapshot is the only writer.
- **Anyone could plant a "Shared ledger" row in anyone's app**, because the membership index only checked "the writer owns the ledger". It now also requires the member to be in the household document AFTER the same batch (`getAfter`), which is exactly how `addMember` writes both documents. The leaver may drop only their own `memberDetails` entry.
- **Rules are tested** (`rules-tests/firestore.rules.test.js`, `npm run test:rules`): the Firestore emulator loads the file and ten tests act as owner, member, stranger and nobody, with and without a verified email. `firebase-tools` is pinned to 13.x because 16 needs Java 25 and this machine has 17; `firebase.json` and `.firebaserc` point the CLI at the rules and the project, so deploying is one command.

## Phase C, done (18 Dec 2026): what the store asks for

Lesson 31 has the full story. In short: in-app account deletion (`profile/deletionPlan.ts` pure + `accountDeletion.ts`, re-auth → untangle households → batched wipe → `deleteUser`, with an `allow delete` on `emailIndex` and a rules test); a privacy policy (`docs/privacy-policy.md`, GitHub Pages) linked from sign-up and Settings through `PrivacyLink`; `allowBackup: false` and `blockedPermissions` for the three unused permissions; reminders on their own channel with a permission prompt on rule save and a "Notifications are off" strip; honest offline copy; `store/listing.md` with the Data safety table and the loan wording; `store/icon-512.png` and `store/feature-graphic.png` from the icon script; `eas.json` submit profile (service account gitignored); `CHANGELOG.md`; a README Release section; `.github/workflows/check.yml` running the gate, expo-doctor and the rules tests. Left open on purpose: the package name decision (M10, the user's call before the first upload), `expo-updates` (L16, not for 1.0), and the hand-taken screenshots.

## Phase D, done (18 Dec 2026): one recipe per job

Lesson 32 has the story. In short: a `ToastProvider` for "that worked" (saves, deletes, import, restore, rename), `ListRow` as the one list row inside one Card per group (Accounts, Loans, Recurring, Goals, Notifications), Add as a header pill with the inline button only in empty states, Delete as the small chip everywhere, labels under the tab icons without growing the pill, a Close button on the iOS modal forms, Home's hero and loans line as doors plus "Add your first expense", a Getting-started card derived from data, chips and titles that quote each other, `filterSections` and `formatAmountDraft` as pure tested helpers, a 1.6× font-scaling cap, `fonts.mono`, Manrope in the flow chart, a true minus in Reports, and the dialog/empty-state sizes in the `type` scale. Left for a later pass: the remaining re-typed sizes in Accounts/LoanDetail/Profile/Home (L10), the missing roles on two Expenses buttons (L9), the `hasPendingWrites` badge and the offline outbox (H5's second half), `expo-updates` (L16) and the package name (M10, the user's decision).

## After the phases: H5's badge and L16

- **H5, second half (the badge).** `subscribeExpenses` listens with `includeMetadataChanges: true` and reports the ids whose snapshot has `metadata.hasPendingWrites`; the expenses slice keeps them as `pendingIds`. A row written on this phone and not yet confirmed shows "⏳ Not synced" (ExpenseItem), and the offline strip counts them ("3 entries are not synced yet. Keep the app open until you reconnect."). Without `includeMetadataChanges` the mark would never clear: the server's acknowledgement changes only metadata, and a plain listener is not called for that. The AsyncStorage outbox (surviving a killed app) is still open; transactions are the only collection marked, since they are what people enter offline.
- **L16.** Lesson 34.
