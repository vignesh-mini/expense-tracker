This is an Expo/React Native mobile application built as a LEARNING project: Expo SDK 58, TypeScript, Redux Toolkit 2 and the Firebase JS SDK (Auth + Firestore). Prioritize mobile-first patterns, performance, cross-platform compatibility, and clear explanations in code comments.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt and follow its links; never answer from memory.

## Commands

```bash
npx expo install <package>  # ALWAYS use instead of npm add — resolves SDK-compatible versions
npm start                   # dev server (Expo Go)
npm run start:clear         # dev server with cleared cache (required after editing .env)
npm run typecheck           # tsc --noEmit
npm run lint                # ESLint (Expo rules + Prettier); `npm run lint:fix` applies fixes
npm test                    # Jest over the pure modules (parser, classifier, balances, helpers)
npm run doctor              # expo-doctor
```

Run `npm run typecheck`, `npm run lint` and `npm test` before declaring any task done. Keep computation in pure modules (selectors memoize, functions compute) so it stays testable without mocks; never read a ref's `.current` during render, and reset state in event handlers rather than in effects.

## Architecture (see docs/ for the full lessons)

- Navigation uses **React Navigation 7** (native-stack + bottom-tabs), NOT Expo Router. Navigators live in `src/navigation/`; typed param lists in `src/navigation/types.ts`.
- State uses **Redux Toolkit**: `src/app/store.ts`, typed hooks in `src/app/hooks.ts`, one slice per feature in `src/features/<feature>/<feature>Slice.ts`. Only serializable data goes into the store.
- Firebase access is isolated in service files (`src/services/firebase.ts`, `src/features/*/…Service.ts`). Screens and slices never import from `firebase/*` directly.
- Feature-based folders: `src/features/<feature>/{types,service,slice,selectors,screens,components}`. Shared UI in `src/components/`, tokens in `src/theme/`, pure helpers in `src/utils/`.
- The UI is the single LIGHT theme "Fresh Light" (lesson 27): page #F2F5F0, white cards, hero #0F3D2E, primary #0B8A5F, and tint pairs (`tints.mint/peach/lavender/sand`: pale fill + dark text) via the tokens in `src/theme/index.ts` (semantic names; `type` holds the spec's type scale). Never hard-code a colour in a screen, and never put `colors.white` text on anything but the hero or a selected chip. There are NO gradients: `src/components/Gradient.tsx` is the single surface-fill component (`tone` = primary | hero | success | warning | danger | surface | page, each a flat colour; `PrimaryGradient` is an alias of tone primary). Shadows are only `shadow.card` and `shadow.control`, no glows. The page background is drawn once in `App.tsx` and by `Screen`, so the stack `contentStyle` and the navigation theme background stay transparent; icons in boxes go through `src/components/IconTile.tsx` (a category's chip is `categoryFill(meta)`); the tab bar is the custom `src/navigation/FloatingTabBar.tsx`: lesson 26's floating pill with a raised active tile (the user's choice over the spec's flat bar) in Fresh Light colours. Home and Insights (the `Dashboard` route) follow the spec layouts exactly.
- Charts are hand-drawn with `react-native-svg` in `src/components/charts/`; do not add a charting library.
- `expo-notifications` is wrapped by `src/services/notifications.ts` (local notifications only; remote push needs a development build). Nothing else imports it.
- Recurring rules (lesson 18) live in `src/features/recurring/` (`users/{uid}/recurring`). The schedule maths is pure (`schedule.ts`, tested); `useRecurringProcessor` in AppTabs materialises due transactions (tagged `recurringId`) and reminders. Scheduled OS notifications are rebuilt with cancel-all + reschedule; never track notification ids. Rules have `mode: auto | manual`; manual ("remind only") rules never materialise, Home shows an Add button (`AddEditExpense` with `ruleId`) until a transaction tagged `recurringId` exists in the period (`isEnteredForPeriod`).
- Loans (lesson 19) live in `src/features/loans/` (`users/{uid}/loans`). Payments are transactions with `loanId`; balances come from `loans/math.ts` (pure, tested) via `selectLoanSummaries`. EMIs are recurring rules with `loanId` (`loans/emiRule.ts`). Net worth for display is `selectTotalNetWorth` (accounts − owed + lent).
- Savings goals (lesson 21) live in `src/features/goals/` (`users/{uid}/goals`). Contributions are transactions with `goalId`; progress comes from `goals/math.ts` (pure, tested) via `selectGoalSummaries`. `GoalPicker` appears in the transaction and rule forms only when the entry is set-aside or a transfer.
- Set-aside semantics (lesson 21): the categories in `SET_ASIDE_CATEGORIES` (savings, investment) are expenses but NOT spending. `selectMonthTotal`/`selectYearTotal` return living spending; `selectMonthSetAside`/`selectYearSetAside` the rest; cash flow is `toCashFlow(income, spent, setAside)` in `expenses/cashFlow.ts` (pure, tested) with fields `saved` (income − spent) and `left` (saved − setAside). Never re-sum categories in a screen to get these numbers.
- Reports (lesson 22) live in `src/features/reports/`: `trends.ts` (`monthlyFlows`, `categoryTrends`) and `csv.ts` (`toCsv`) are pure and tested; `exportService.ts` is the ONLY file importing `expo-file-system` / `expo-sharing` (File API: `new File(Paths.cache, name)`, `create({ overwrite: true })`, `write`, then `Sharing.shareAsync`). `FlowChart` in `src/components/charts/` is the stacked month chart; `charts/scale.ts` holds `niceCeil`.
- Live data (lesson 23): every collection/document is an `onSnapshot` subscription (`subscribeX` in each service) driven by `useLiveData(source, xLive)` from the loader hooks in AppTabs. A slice's list has exactly two writers, `liveReceived` and `cacheRestored`; write thunks only toggle `saving`/`mutating` and never patch items. Statuses include `cached` (from the disk cache in `src/app/cache*.ts`; do not act on it, wait for `succeeded`). Never add a `fetchX` thunk or pull-to-refresh.
- Backup (lesson 24) lives in `src/features/backup/`: `backup.ts` is pure (format, `parseBackup` tolerates and reports, `planRestore`), `backupFiles.ts` is the only importer of `expo-document-picker`, `backupService.ts` restores with `setDoc` by id in batches of 400 (idempotent merge; no deletes). Sharing any text file goes through `reports/exportService.shareTextFile(name, text, { mimeType, uti })`.
- Household sharing (lesson 25) lives in `src/features/household/`. A household IS the owner's `users/{uid}` tree, opened to `settings/household.members` by the rules. Two uids exist: the signed-in user (`requireUid`, `useLiveData(..., 'user')`, household management only) and the LEDGER being viewed (`requireLedgerUid`, default `useLiveData` scope, every data thunk/service/cache). `ledgerSwitched` (src/app/ledgerActions.ts) resets every data slice like sign-out. Rule-generated transactions use `generatedExpenseId(ruleId, dueDate)` as their document id. Rules must be republished (profiles, memberships paths).
- In-app notifications (the bell on Home) are a device-local slice in `src/features/notifications/`; raise one with `dispatch(notificationAdded({ title, body, tone }))`. Budget alerts already do.
- Android focus rule (lesson 26): never change shadow/elevation props on a TextInput or any ancestor in response to focus; it drops focus before the keyboard opens. Focus feedback = border/colour only, glow iOS-only via `Platform.select`.
- Keyboard rule (lesson 26, measured on device): on Android the window resizes for the keyboard by itself; `KeyboardAvoidingView` is iOS-only (`behavior={Platform.OS === 'ios' ? 'padding' : undefined}`) and `Screen` reveals a hidden field at most once per layout. Do not add timers or extra scroll-into-view logic without measuring with `adb shell uiautomator dump`.
- First-load rule (lesson 26): a data screen shows a skeleton from `src/components/Skeleton.tsx` while its slice is idle/loading (use the selectors in `src/app/loadingSelectors.ts`), never a spinner or a flash of zeros; `cached` counts as loaded.
- Typeface rule (lesson 26): import `Text` from `src/components/Text.tsx` and `TextInput` from `src/components/TextInput.tsx`, never from react-native (ESLint enforces it). Manrope is loaded once in `App.tsx` as one family with five faces, so styles keep using `fontWeight`; `fonts.family` in the theme is the only place the name lives.
- Profile (lesson 27) lives in `src/features/profile/` and opens from Home's avatar/greeting and Settings' profile card. Its numbers come from `selectProfileStats` over the pure `stats.ts` (tested); renaming is the `updateDisplayName` auth thunk (`updateProfile` does not fire `onAuthStateChanged`, so the thunk returns the new user). `AuthUser.createdAt` is an ISO string from Firebase metadata. The profile PHOTO is a 256px base64 JPEG in `users/{uid}/settings/profile` (Firestore, not Storage), live via `useProfileLoader` (scope 'user', not reset on ledger switch, not cached); `profilePhoto.ts` is the ONLY importer of `expo-image-picker` / `expo-image-manipulator` (SDK 58 contextual `ImageManipulator.manipulate` API); avatars render through `profile/components/ProfileAvatar.tsx`.
- Alerts and confirmations go through `useDialog()` from `src/components/dialog/` (Promise-based `alert`, `confirm`, `show`; tones info/success/warning/danger). `DialogProvider` is mounted once in `App.tsx`. Never call `Alert.alert`.
- Budgets live in `src/features/budgets/` (Firestore doc `users/{uid}/settings/budget`). Budget-vs-spending is derived in `budgets/selectors.ts`, never stored.
- The notes importer is two pure modules, `expenses/importParser.ts` and `expenses/categorize.ts`; keep them free of Redux and Firebase so they stay testable. Bulk writes go through `upsertExpenses` (Firestore batch).
- Transactions (lesson 15): the `expenses` folder, slice and Firestore collection hold ALL kinds (`kind: expense | income | transfer`, `accountId`, `toAccountId`). Spending-only selectors derive from `selectAllExpenses`; the list uses `selectAllTransactions`. Accounts live in `src/features/accounts/` (`users/{uid}/accounts`); balances and net worth are derived in `accounts/selectors.ts`, never stored.
- Categories are an OPEN set: `ExpenseCategory` is `BuiltInCategory | (string & {})`. Never index `CATEGORY_META` with an expense's category; go through `selectCategoryMetaMap` / `getCategoryMeta` / `selectCategoryOptions` in `src/features/categories/selectors.ts`. Custom categories are stored as an array in `users/{uid}/settings/categories`.
- Path alias `@/` maps to `src/`.
- Firebase config comes from `EXPO_PUBLIC_*` variables in `.env` (never committed). `.env.example` lists them.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build.
- Prefer recommended Expo modules over third-party libraries.
- This is a teaching codebase: when adding code, keep the explanatory comments style and add a short note to the relevant `docs/` lesson.
