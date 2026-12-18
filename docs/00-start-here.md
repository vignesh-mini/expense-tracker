# 00 · Start here

## What you are building

A personal expense tracker:

- Create an account / sign in (Firebase Auth, email + password)
- Add, edit and delete expenses, income and transfers; accounts with derived balances
- See where the money goes by day, month and year, with charts and a category breakdown
- Set a monthly budget with per-category caps and get alerted the moment you cross one
- Your data is private: stored in Firestore under your own user id, protected by security rules
- Your session survives app restarts

Small enough to finish, big enough to touch every real-world concern: auth, async data, forms, lists, navigation and typed state.

## The stack, and why each piece

**Expo** is the official recommended way to start a React Native app. It gives you the native build already compiled (the Expo Go app), so you edit JavaScript and see it on your phone instantly. When you later need custom native code you create a "development build"; nothing you learn here changes.

**TypeScript** is non-negotiable in professional React Native. It turns "undefined is not an object" crashes on a user's phone into red squiggles in your editor.

**Redux Toolkit (RTK)** is the official, batteries-included way to use Redux. Plain Redux needs a lot of boilerplate; RTK gives you `createSlice`, `createAsyncThunk` and `createSelector` so a feature is one small file. Your work app uses it; most job postings still ask for it.

**Firebase JS SDK** gives you a login system and a cloud database with no server to write or host. We use the JavaScript SDK (not `@react-native-firebase`) because it runs in Expo Go without any native setup.

**React Navigation** is the standard navigation library. Expo Router (file-based routing) is built on top of it, so learning React Navigation first means you understand both.

## How data flows: the one diagram to memorise

```
┌──────────┐  dispatch(addExpense(input))   ┌───────────────┐   addDoc()   ┌───────────┐
│  Screen  │ ─────────────────────────────▶ │  Thunk        │ ───────────▶ │ Firestore │
│ (React)  │                                │ (async logic) │ ◀─────────── │  (cloud)  │
└──────────┘                                └───────┬───────┘   new doc    └───────────┘
      ▲                                             │ dispatches
      │ useAppSelector(selectAllExpenses)           │ expenses/add/fulfilled { payload }
      │                                             ▼
┌─────┴──────┐  new state object           ┌───────────────┐
│  Selector  │ ◀────────────────────────── │   Reducer     │
│ (derive)   │                             │ (pure update) │
└────────────┘                             └───────────────┘
                                                  │
                                            ┌─────▼─────┐
                                            │   Store   │  { auth: {...}, expenses: {...} }
                                            └───────────┘
```

1. A screen **dispatches** an action. For async work the action is a **thunk** (a function).
2. The thunk calls a **service** (our thin wrapper around Firebase) and awaits the result.
3. RTK automatically dispatches `pending`, then `fulfilled` or `rejected`.
4. **Reducers** react to those actions and produce a new state.
5. **Selectors** read (and derive) data from state; components re-render only when the selected value changes.

A bank analogy that holds up well: you never walk into the vault (state) yourself. You fill in a slip (action) and hand it to the teller (dispatch). The bank's rules (reducers) decide what changes. The screen (selector) shows you the new balance. Some requests need a phone call to head office (async thunk): the teller stamps the slip "pending", makes the call, then stamps it "fulfilled" or "rejected".

## How to learn with this repo

- Every file starts with a comment explaining _why_ it exists, not just what it does. Read the comment, then the code.
- Each lesson in `docs/` names the files it covers. Open them side by side.
- Change something and watch what breaks. Rename `selectAuthUser`, remove a `?`, add a category to `EXPENSE_CATEGORIES` without updating `CATEGORY_META`. TypeScript's error messages are the best teacher in the room.
- When a concept clicks, do the matching exercise in `docs/09-exercises.md`.

## Suggested order

| Lesson                     | Time    | You will understand                                                                                             |
| -------------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| 01 Project setup           | 20 min  | What Expo generated and what each root file does                                                                |
| 02 TypeScript essentials   | 45 min  | Every TS feature used in the code, with real lines                                                              |
| 03 Folder structure        | 15 min  | Why "feature folders" and which file may import which                                                           |
| 04 Redux Toolkit           | 90 min  | The core of this project                                                                                        |
| 05 Firebase setup          | 30 min  | Console walkthrough; the app works after this                                                                   |
| 06 Auth flow               | 30 min  | Session restore, listener, protected navigation                                                                 |
| 07 Expenses CRUD           | 60 min  | Firestore model, services, thunks, cached list updates                                                          |
| 08 Navigation              | 30 min  | Typed stacks/tabs, modals, nested navigation                                                                    |
| 10 Budgets and alerts      | 60 min  | A second feature end to end, cross-slice selectors, local notifications                                         |
| 11 Dashboard and charts    | 60 min  | Time series, SVG charts, SectionList, period navigation                                                         |
| 12 Theme and polish        | 40 min  | Dark theme from tokens, navigation theme, gradients, an in-app dialog instead of Alert.alert                    |
| 13 Custom categories       | 45 min  | Opening a closed union, a registry selector, one-document storage                                               |
| 14 Import from notes       | 45 min  | Pure parser, keyword classifier, add-or-replace, batched writes                                                 |
| 15 Income and accounts     | 60 min  | Transaction kinds, additive schema change, derived balances, cash flow                                          |
| 16 Home and notifications  | 30 min  | Composition-only screens, a device-local slice, prepare callbacks                                               |
| 17 Quality tooling         | 30 min  | What lint caught, pure-function tests, the error boundary                                                       |
| 18 Recurring and reminders | 60 min  | Template + schedule, idempotent processing, scheduled notifications                                             |
| 19 Loans and debts         | 45 min  | Payments as tagged transactions, composing features, honest net worth                                           |
| 20 Data tools              | 15 min  | Starting over on purpose: batch deletes, one honest confirmation                                                |
| 21 Goals and set-aside     | 45 min  | Set-aside semantics in one pure function, goals as target + tag, derived progress                               |
| 22 Reports and export      | 45 min  | Monthly flows and category trends as pure maths, a stacked chart, CSV via the share sheet                       |
| 23 Real-time and offline   | 45 min  | onSnapshot through one hook, two writers per list, a tested disk cache, an offline strip                        |
| 24 Backup and restore      | 30 min  | A file format with a marker and version, parse-and-report, restore by id in batches                             |
| 25 Household sharing       | 60 min  | Sharing by rules not by copying, get() in rules, user uid vs ledger uid, idempotent ids                         |
| 26 Design refresh          | 30 min  | Change the design system, not the screens: tones, one page gradient, sheen, press feedback                      |
| 27 Fresh Light redesign    | 30 min  | A whole new theme from a written spec: semantic tokens, tint pairs, spec rules as pure functions                |
| 28 Release readiness       | 30 min  | app.json for a real build, EAS env vars, a preview APK, a checklist for the first install                       |
| 29 Audit fixes             | 30 min  | What a code review found: wrong numbers, lost data, friction, and the lesson behind each fix                    |
| 30 Release audit           | 20 min  | Three reviewers before the store: blockers, security rules, data flow, UX, and a four-phase plan                |
| 31 Play Store              | 45 min  | What Google asks of an app with sign-up: deletion, a policy, honest permissions, the listing, a release process |
| 32 UX consistency          | 30 min  | One recipe per job: toast, ListRow, Add/Delete, tab labels, doors on Home, getting started                      |
| 09 Exercises               | ongoing | Make it yours                                                                                                   |

## Run it now

```bash
npm install
npm run start:clear
```

Scan the QR code with Expo Go. You will see the "Firebase setup needed" screen: that is expected until you finish lesson 05. Everything else (navigation, Redux, screens) is already wired and type-checked.
