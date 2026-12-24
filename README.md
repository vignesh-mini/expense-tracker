# KaasuPlan

A personal expense tracker and planner. "Kaasu" is Tamil for money. (It was called Kanaku Vazhaku until the first Play release; the backup format id and a few storage keys keep that name so older data still loads.)

A learning project that builds a real, working expense tracker from scratch with:

| Layer         | Choice                                              | Why                                                                        |
| ------------- | --------------------------------------------------- | -------------------------------------------------------------------------- |
| App framework | **Expo SDK 58** (React Native 0.88)                 | Runs in Expo Go on your phone in seconds, no Xcode/Android Studio needed   |
| Language      | **TypeScript** (strict)                             | Catches whole classes of bugs before the app even starts                   |
| State         | **Redux Toolkit 2** + React Redux                   | Predictable shared state, async thunks, memoized selectors                 |
| Backend       | **Firebase JS SDK** (Auth + Firestore)              | Email/password sign-in and a per-user cloud database with zero server code |
| Navigation    | **React Navigation 7** (native stack + bottom tabs) | Explicit, typed navigation; the same library your work app uses            |

## What it does

- Email / password accounts with a session that survives restarts
- Add, edit and delete expenses: hero amount field, category tiles, native date picker; the list is grouped by day with month navigation
- Ten built-in categories plus your own: tap Other, name it, pick an icon, and it is saved to your account
- Import a whole month from your notes app: paste "title -- amount" lines under day headers, preview the guessed categories, import in one batch; re-importing replaces instead of duplicating
- Income and transfers alongside expenses; accounts (cash, bank, card, wallet) with derived balances and net worth; cash flow with a savings rate on the dashboard
- A Home tab with total balance, quick actions, savings and recent activity, plus a notification bell with an in-app tray
- Recurring rules (rent, salary, EMIs, SIPs) that add their transactions on the due date, catch up after days offline, and remind you before, even with the app closed
- Loans and debts in both directions: terms, derived balances from tagged payments, EMI rules, projected finish month, net worth that subtracts what you owe
- Dashboard: month or year view, spending-by-day / by-month bar chart, daily average, top day, change versus last month, category breakdown
- Monthly budget with per-category caps: progress bars, over-budget banners, and alerts (in-app dialog + local notification) the moment a cap is crossed
- Fresh Light theme (pale page, white cards, one deep green, four tint pairs) driven entirely by design tokens, Manrope typeface, skeleton loaders on first load

## Run it

```bash
npm install
cp .env.example .env        # then fill in your Firebase values (see docs/05-firebase-setup.md)
npm run start:clear         # scan the QR code with Expo Go
```

Until `.env` is filled in, the app boots to a "Firebase setup needed" screen that tells you what to do.

Useful scripts:

```bash
npm run typecheck   # TypeScript, zero errors expected
npm run lint        # ESLint + Prettier (lint:fix applies fixes)
npm test            # Jest unit tests for the pure modules
npm run doctor      # expo-doctor dependency/config checks
```

## Learn it

The `docs/` folder is a course. Read it in order; each lesson points at the exact files it explains.

1. [Start here](docs/00-start-here.md): the big picture and how data flows through the app
2. [Project setup](docs/01-project-setup.md): Expo, the files in the root, env variables
3. [TypeScript essentials](docs/02-typescript-essentials.md): every TS feature the app uses, with the real lines
4. [Folder structure](docs/03-folder-structure.md): feature-based layout and the dependency rules
5. [Redux Toolkit](docs/04-redux-toolkit.md): store, slices, thunks, selectors, typed hooks
6. [Firebase setup](docs/05-firebase-setup.md): console walkthrough, security rules, troubleshooting
7. [Auth flow](docs/06-auth-flow.md): session persistence, listener, protected navigation
8. [Expenses CRUD](docs/07-expenses-crud.md): Firestore data model, service layer, cached list updates
9. [Navigation](docs/08-navigation.md): typed stacks and tabs, modals, auth switching
10. [Budgets and alerts](docs/10-budgets-and-alerts.md): a second feature end to end, cross-slice selectors, local notifications
11. [Dashboard and charts](docs/11-dashboard-and-charts.md): time series, hand-drawn SVG charts, SectionList, period navigation
12. [Theme and polish](docs/12-theme-and-polish.md): a dark theme from tokens alone, navigation theme, gradients, glass and glow
13. [Custom categories](docs/13-custom-categories.md): opening a closed union, a category registry, one-document storage
14. [Import from notes](docs/14-import-from-notes.md): a pure parser, a keyword classifier, add-or-replace with batched writes
15. [Income and accounts](docs/15-income-and-accounts.md): three transaction kinds, an additive schema change, derived balances, cash flow
16. [Home tab and the notification tray](docs/16-home-and-notifications.md): a screen made of composition, a slice with no thunks, prepare callbacks
17. [Quality tooling](docs/17-quality-tooling.md): what lint found, tests for the pure parts, the error boundary
18. [Recurring and reminders](docs/18-recurring-and-reminders.md): templates plus schedules, idempotent processing, scheduled OS notifications
19. [Loans and debts](docs/19-loans-and-debts.md): payments as tagged transactions, EMIs through recurring rules, honest net worth
20. [Data tools](docs/20-data-tools.md): wiping parts of the ledger on purpose, batch deletes, one honest confirmation
21. [Savings goals and money set aside](docs/21-goals-and-set-aside.md): savings and investments kept out of "spent", goals as a target plus a tag, derived progress
22. [Reports and export](docs/22-reports-and-export.md): month-by-month cash flow, category trends, a stacked SVG chart, CSV through the share sheet
23. [Real-time and offline](docs/23-realtime-and-offline.md): onSnapshot subscriptions through one hook, slices that stop guessing, a disk cache for cold starts, an offline strip
24. [Backup and restore](docs/24-backup-and-restore.md): one JSON file with everything, parsing without trust, idempotent restore by id
25. [Household sharing](docs/25-household-sharing.md): a household is the owner's ledger, rules that get() a membership list, two uids, deterministic ids against races
26. [Design refresh](docs/26-design-refresh.md): gradient tones by name, one page gradient, sheened cards, buttons that respond
27. [Fresh Light redesign](docs/27-fresh-light-redesign.md): a whole new light theme from a written spec, tint pairs, spec rules as pure functions, a profile screen
28. [Release readiness](docs/28-release-readiness.md): what a build reads that Expo Go ignored, EAS environment variables, a preview APK, the first-install checklist
29. [Audit fixes](docs/29-audit-fixes.md): what a code review found and the lesson behind each fix
30. [Release audit](docs/30-release-audit.md): three reviewers before the store, blockers to UX polish, a four-phase plan
31. [Play Store](docs/31-play-store.md): account deletion, a privacy policy, permissions and backup, the listing, submission and CI
32. [UX consistency](docs/32-ux-consistency.md): one recipe per job: a toast, one list row, one Add and one Delete, labels, doors, a getting-started card
33. [Component tests](docs/33-component-tests.md): React Native Testing Library, a real store per test, mocking only the service call
34. [Over-the-air updates](docs/34-over-the-air-updates.md): expo-updates, channels, a fingerprint runtime version, what an update can and cannot change
35. [Tamil and English](docs/35-tamil-and-english.md): a typed dictionary, the language in Redux so selectors translate, dates outside React
36. [App lock](docs/36-app-lock.md): the phone checks the fingerprint or PIN, a pure grace-period rule, a cover over the navigator
37. [Safe to spend](docs/37-safe-to-spend.md): today's share of what is left after bills, and a month-end forecast from the everyday pace
38. [Split bills](docs/38-split-bills.md): one expense with others' shares, your share as spending, pay-backs that are not income, balances derived per person
39. [Faster entry](docs/39-faster-entry.md): one-tap chips for the entries you make often, derived from history
40. [Entries from bank SMS](docs/40-bank-sms.md): a pure parser tested on real messages, accounts matched by last digits, a prefilled form, never auto-saved; then the app's own Kotlin module reads new bank SMS and notifies; phase C learns payee names, pairs a card bill's two SMS and checks the bank's balance
41. [Credit card cycles](docs/41-card-cycles.md): statement and due days turn a card's balance into a bill, derived from the same transactions, with a card screen, Home strip and reminders
42. [Month review](docs/42-month-review.md): last month next to the month before from the selectors that already exist (change, what went up and down, no-spend days, budget kept), offered on Home and by a notification on the 1st
43. [Subscription detector](docs/43-subscription-detector.md): payments typed every month or year for a steady amount, found in the history and turned into a rule in one tap; "Not a repeat" is the one stored answer
44. [Sinking funds](docs/44-sinking-funds.md): a goal that repeats every year for insurance, fees or festivals; the cycle rolls itself and Goals says what to put aside this month
45. [Net worth history](docs/45-net-worth-history.md): every month end worked out again from the entries and loans, never snapshotted, drawn by a hand-made line chart that can go below zero
46. [Bill calendar](docs/46-bill-calendar.md): rules, loan EMIs, card bills, yearly expenses and likely subscriptions placed on one month grid, from the modules that already own them
47. [Unusual spending](docs/47-unusual-spending.md): a category running ahead of the same days in past months, or one entry far above its median, flagged on Insights and in the bell only when new
48. [Tax saving](docs/48-tax-saving.md): an optional 80C / 80D / NPS tag on entries, each section filled towards its limit by financial year, suggestions to tag, and a 1 March nudge
49. [Tags and events](docs/49-tags-and-events.md): optional tags on entries, matched in any spelling, totalled across categories (your share) for a trip or an occasion
50. [Emergency fund meter](docs/50-emergency-fund.md): reachable money (no cards, FDs switched off) over the average of the last full months of living, against a 3, 6 or 12 month target
51. [Quick add by text](docs/51-quick-add.md): "tea 20 cash" on Home, parsed into amount, account, day and a learned category, previewed before Save
52. [Fuel log](docs/52-fuel-log.md): odometer, litres and vehicle on petrol entries; mileage and cost per km by the full-tank method, per vehicle
53. [Year in review](docs/53-year-in-review.md): the month review's yearly sibling: the year against the one before, standout months, categories and net worth, offered in January
54. [Investments](docs/54-investments.md): a new `holdings` collection taken through rules, live data, cache, backup and account deletion; invested and gain derived from tagged entries, the typed value counted in net worth
41. [Exercises](docs/09-exercises.md): graded practice tasks to extend the app yourself

## Release

The app ships to Google Play from EAS (lessons 28 and 31). The short version:

```bash
npm run check:release                     # typecheck, lint, tests, expo-doctor, dependency check
npm run test:rules                        # security rules on the emulator (Java 17+)
npm run build:preview                     # installable APK for testers (internal distribution)
npm run update:preview -- "What changed"  # JS-only fix to preview builds over the air (lesson 34)
eas build -p android --profile production # AAB for the Play Console
eas submit -p android --latest            # after the first manual upload; needs play-service-account.json (gitignored)
```

Bump `expo.version` in `app.json` and add a `CHANGELOG.md` entry before a production build; the Android `versionCode` increments on EAS by itself. The privacy policy is `docs/privacy-policy.md`, published by GitHub Pages; the listing text and Data safety answers are in `store/listing.md`; `store/icon-512.png` and `store/feature-graphic.png` come from `node scripts/make-icons.js`. The full launch checklist is at the end of `docs/31-play-store.md`.

## Project map

```
App.tsx                         providers only
src/
  app/        store.ts, hooks.ts, requireUid.ts   Redux wiring
  components/ Button, TextField, DateField, Card, IconTile, PrimaryGradient, Screen…  shared, "dumb" UI
    charts/   BarChart, FlowChart, ProgressRing   hand-drawn with react-native-svg
  features/
    auth/      types, authService, authSlice, useAuthListener, screens/
    expenses/  types, categories, expensesService, expensesSlice, selectors, screens/, components/
    accounts/  types, accountsService, accountsSlice, selectors, useAccountsLoader, screens/, components/
    budgets/   types, budgetService, budgetSlice, selectors, useBudgetAlerts, screens/, components/
    categories/ types, categoriesService, categoriesSlice, selectors, useCategoriesLoader, components/
    home/      screens/                            the overview tab (lesson 16)
    dashboard/ screens/, components/              month / year view, charts, insights
    notifications/ types, notificationsService, notificationsSlice, useNotificationsSync, screens/
    recurring/ types, schedule (pure), recurringService, recurringSlice, selectors, useRecurringProcessor, screens/
    loans/     types, math (pure), emiRule, loansService, loansSlice, selectors, useLoansLoader, screens/
    goals/     types, math (pure), goalsService, goalsSlice, selectors, useGoalsLoader, screens/, components/
    reports/   trends + csv (pure), exportService (the only expo-file-system/expo-sharing importer), screens/
    backup/    backup (pure), backupFiles, backupService, screens/
    household/ types, ledger (pure), householdService, householdSlice, selectors, useHouseholdLoader, screens/
    profile/   stats (pure), profileService, profilePhoto (the only expo-image-picker importer), screens/, components/
    settings/  screens/
  navigation/ types.ts, AppTabs.tsx, FloatingTabBar.tsx, RootNavigator.tsx
  services/   firebase.ts (lazy init), firebaseErrors.ts, writes.ts (queued writes), notifications.ts
  theme/      colours, gradients, shadow, spacing, radius, typography
  types/      TypeScript augmentations
  utils/      pure helpers (format.ts)
design/       source artwork (logo, background, wordmark originals; not bundled)
docs/         the lessons
scripts/      make-emblem.js draws assets/emblem.png; make-icons.js cuts every icon PNG from it (npm run icons)
firestore.rules                 paste into the Firebase console
```
