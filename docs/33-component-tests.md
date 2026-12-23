# 33. Component tests with React Native Testing Library

Until now every test was over a PURE module: the parser, the balance maths, the period helpers. That covered the arithmetic and nothing a user touches. The bug "the Card tab shows the bank accounts too" lives in a component, and only a rendered test can catch it. This lesson adds React Native Testing Library (RNTL) and four screen-level test files.

## Setup

- `jest-expo` was already the preset (`package.json` `jest.preset`). RNTL is added as a dev dependency: `npx expo install @testing-library/react-native -- --dev`. On Windows PowerShell the `--` must be quoted (`"--"`), and even then check `package.json`: here it landed in `dependencies` and was moved by hand.
- `react-test-renderer` is NOT used: it is deprecated and does not support React 19. RNTL 14 renders with its own `test-renderer`.
- **RNTL 14 is async.** `render`, `fireEvent.press` and `fireEvent.changeText` return Promises (React 19 renders concurrently). Every call is awaited; a forgotten `await` shows up as "`render` function has not been called".
- `transformIgnorePatterns` lets Babel compile the ESM packages Jest cannot load as-is: React Native, Expo, React Navigation, `react-native-svg`, and (beyond the Expo docs' list) `react-redux`, `@reduxjs/toolkit`, `redux`, `reselect`, `immer`, `firebase`, `@firebase/*`.
- `jest.testTimeout` is 30 s, not Jest's default 5 s. With a warm transform cache the whole suite runs in about 3 s, but on a cold cache (a fresh CI runner, or `npx jest --no-cache`) the FIRST component render compiles React Native, Navigation and Firebase through Babel and took over 5 s. The test then failed with "Exceeded timeout of 5000 ms" on CI and passed on the next push. A test that fails only sometimes is a timeout until shown otherwise: reproduce it with `--no-cache` before calling it flaky.
- `src/test-utils/jest.setup.tsx` (`jest.setupFiles`) replaces only NATIVE things Node does not have: AsyncStorage (its library's own Jest mock), icon fonts (each Ionicons becomes an empty view with `testID="icon-<name>"`), and `services/notifications` (the one wrapper around expo-notifications; it installs a native handler when it loads). `jest.mock` factories are hoisted above imports, so they use `require`, the one place that ESLint rule is off.

## The harness: real store, real reducers

`src/app/store.ts` now exports `rootReducer` and `makeStore(preloaded?)`; the app's `store` is `makeStore()`. A factory means each test gets a FRESH store, so no state leaks between tests.

`src/test-utils/render.tsx`:

- `seedStore({ accounts, transactions, pendingIds })` dispatches what the app dispatches at runtime: `userChanged` (a signed-in user, so `requireLedgerUid` works), then the live `received` actions. Every selector and thunk under test is the real one.
- `renderWithProviders(ui, store)` wraps the component in what `App.tsx` provides: Redux, `SafeAreaProvider` with `initialMetrics` (without them it renders nothing in Jest), the dialog host and the toast host.
- `account(...)` and `transaction(...)` build minimal fixtures.

Navigation is deliberately NOT in the harness. A test mocks `useNavigation` (and `usePreventRemove` for forms with the unsaved guard) or passes a fake `navigation` prop, so each test states where a tap should go.

## What is mocked, and why so little

Only the Firestore SERVICE call a test is about, e.g. `setOpeningBalances` in `SetBalancesScreen.test.tsx`. Everything between the tap and that call (screen state, the thunk, `requireSynced`, `openingForBalance`) runs for real, so the assertion "typing 25,000 for KOTAK saves an opening of 2,11,191.05" proves the whole chain.

## The tests

- `accounts/__tests__/AccountPicker.test.tsx`: tabs only until a kind is chosen; Bank lists only banks; a single card is picked on the tab tap; editing opens on the saved kind; income/transfer variants; "Add UPI / wallet" navigates with the type.
- `accounts/__tests__/SetBalancesScreen.test.tsx`: "App shows" captions, bank and card (owed) conversions, blank fields untouched, back after save.
- `expenses/__tests__/ExpensesListScreen.test.tsx`: Month opens grouped by weeks; Week and Day switch labels and groupings; the Previous-day arrow and "Back to today"; the "Not synced" mark on exactly the pending row. Dates are relative to the real today (`todayISO`, `daysAgoISO`), so the tests pass on any day.

## Querying like a user

Prefer what a user perceives: `getByText('Bank')`, `getByLabelText('Credit card')` (the accessibility label a screen reader speaks). If a component is hard to query, that is usually an accessibility gap worth fixing in the component, not a reason for a `testID`.

## Self-test

1. Why does `renderWithProviders` take a store instead of creating one inside?
2. Remove an `await` before `fireEvent.press` in the picker test. What fails, and why that message?
3. Why mock `setOpeningBalances` and not the `setCurrentBalances` thunk?
