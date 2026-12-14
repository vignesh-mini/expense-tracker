# 09 · Exercises

Each exercise names the files to touch and the concept it reinforces. Do them in order within a tier; tiers can be mixed. Run `npm run typecheck` after each one.

Two exercises from the first version of this list (month navigation, monthly budget) became lessons 10 and 11. If you did them yourself, compare your solution with `PeriodHeader.tsx` and `src/features/budgets/`.

## Tier 1 · Warm-ups (30 min each)

### 1. Add a category
Add `'education'` to `EXPENSE_CATEGORIES`. Follow the compiler errors until it builds. Pick an Ionicons name from <https://icons.expo.fyi>. Check the Budget screen: the new category gets a cap row for free. Why?
*Reinforces: `as const` unions, `Record` exhaustiveness.*

### 2. Week view
Add `'week'` to `Period` in `PeriodHeader`. Write `weekKey(iso)` / `datesOfWeek(key)` helpers in `utils/format.ts` (Monday to Sunday), a `selectDailyTotalsForWeek` selector, and a third branch in `DashboardScreen`.
*Reinforces: period filters as string prefixes, time series with empty slots.*

### 3. Currency setting
Add `currency: 'INR' | 'USD' | 'EUR'` to a new `settings` slice with a `currencyChanged` reducer. Read it in `formatCurrency` callers. Persist it with AsyncStorage (load on launch, save on change) using a small `settingsService`.
*Reinforces: a new slice end-to-end, side effects outside reducers.*

## Tier 2 · Real features (1-3 h each)

### 4. Real-time updates with `onSnapshot`
Add `subscribeToExpenses(uid, cb)` to the service (sketch in lesson 07). Add an `expensesReceived(items)` reducer. Create `useExpensesListener()` modelled on `useAuthListener`, mount it in `AppTabs`. Remove the `items` updates from the add/update/delete `fulfilled` cases and the `fetchExpenses` effect. Open the Firestore console and edit a document: the app updates live, and `useBudgetAlerts` fires without any change to it.
*Reinforces: push vs pull, listener hooks, reducer simplification.*

### 5. Optimistic updates
For `deleteExpense`: remove the item in `pending`, and put it back in `rejected` (store a copy via `meta.arg` or a temporary `removed` map). Turn off Wi-Fi and delete to watch the rollback.
*Reinforces: thunk lifecycle, `action.meta.arg`, UX trade-offs.*

### 6. Per-month budgets
Today one budget applies to every month. Store overrides at `users/{uid}/budgets/{month}` and fall back to the default when none exists. `selectBudgetLines` already receives the month; make `selectBudget` take it too. Update `firestore.rules`.
*Reinforces: document ids as keys, fallback logic in selectors, rules for a new path.*

### 7. RTK Query instead of thunks
Create `expensesApi = createApi({ baseQuery: fakeBaseQuery(), endpoints: ... })` using `queryFn` to call the service functions, with `providesTags`/`invalidatesTags` for cache invalidation. Replace `useAppSelector(selectAllExpenses)` with `useGetExpensesQuery()`. Compare the amount of code.
*Reinforces: when a data-fetching layer beats hand-written thunks.*

### 8. Title suggestions
As the user types a title, show up to five previous titles that start with the same letters (derived from `selectAllExpenses`, most frequent first). Tapping one fills the title AND selects that expense's usual category.
*Reinforces: derived data from the store, controlled inputs, small UX wins that compound.*

### 9. Alert history
Every time `useBudgetAlerts` fires, append `{ at, title, body }` to `users/{uid}/alerts`. Show the last ten on the Settings screen. Then add a "Mute alerts" switch stored in the budget document and respected by the hook.
*Reinforces: side effects that also write, a switch read by a hook.*

## Tier 3 · Engineering (half a day each)

### 10. Tests
Jest is set up (lesson 17) with tests for the parser, classifier, balances and date helpers. Add the ones that need a store or a screen: `npx expo install @testing-library/react-native --dev`, then write:
- `authSlice.test.ts`: `reducer(undefined, userChanged(null))` yields `status: 'signedOut'`.
- `selectors.test.ts`: `selectMonthTotalsByCategory` percentages sum to ~100; `selectDailyTotalsForMonth` returns `daysInMonth` points.
- `budgets/selectors.test.ts`: a line at exactly 80% is `'warning'`, at 100% is `'warning'`, at 100.01% is `'over'`.
- `importParser.test.ts`: a three-day note yields the right items and dates; a `Total` mismatch produces exactly one warning; `planImport` pairs the n-th duplicate title with the n-th existing row.
- `LoginScreen.test.tsx`: pressing Sign in with empty fields shows both errors and does not dispatch.
Mock `authService` with `jest.mock`.
*Reinforces: why slices and services are separated; testable boundaries.*

### 11. Migrate to Expo Router
Follow the Expo Router docs. Map each navigator to a `_layout.tsx` and each screen to a route file. Keep every feature file untouched; only `src/navigation/` and `App.tsx` disappear.
*Reinforces: navigation concepts are portable; feature folders pay off.*

### 12. Performance pass
Swap `SectionList` for `@shopify/flash-list`. Add 500 fake expenses with a dev-only button. Profile with the React Native DevTools performance tab before and after. Check whether `BarChart` re-renders when you scroll.
*Reinforces: list virtualisation, measuring instead of guessing.*

### 13. Light mode
The app is dark-only (lesson 12). Add a `lightColors` object with the same keys, a `useTheme()` hook reading `useColorScheme()`, and refactor `StyleSheet.create` calls into functions of the theme (or a `createStyles(theme)` helper). Set `userInterfaceStyle: 'automatic'` in `app.json` and pass `DefaultTheme` or `DarkTheme` to the NavigationContainer to match. Re-check the category palette against the light surface.
*Reinforces: why tokens were centralised in lesson 01, and why their names are semantic.*

### 14. Ship it
Create an Expo account, run `npx eas-cli@latest build --profile preview --platform android`, install the APK on your phone. The `expo-notifications` plugin in `app.json` now matters. Then `eas update` to push a JS change without rebuilding.
*Reinforces: the Expo release pipeline.*

## Stretch ideas

- Receipt photo per expense with `expo-image-picker` + Firebase Storage
- Recurring rules already materialise on the device (lesson 18); move the processing to a Cloud Function so entries appear even when no device opens the app
- Export the month as CSV with `expo-file-system` + `expo-sharing`
- Biometric lock on launch with `expo-local-authentication`
- Household sharing: a `households/{id}` collection with `members: [uid]` and rules that check membership
- A line chart of the running total through the month, drawn with `Path` in react-native-svg
- Treat Savings as money set aside, not spent: exclude it from the spending totals and budget lines, and show a "Saved this month" tile on the dashboard instead
- A "Manage categories" screen under Settings: rename, re-icon and delete custom categories, reassigning their expenses to Other (or to a category the user picks) before deleting
- Rename the `expenses` collection to `transactions` with a one-time in-app migration (copy, verify counts, switch the service, delete the old documents), then rename the folder and slice to match
- "Reassign to another account" when deleting an account: a batch update over every transaction that names it
- Amortisation for loans: split each EMI into interest and principal from the rate, and show the true remaining principal and total interest paid
- Treat "Loan repaid to me" as return of capital: exclude it from income in the cash-flow selectors while keeping it in account balances

## How to know you have learned it

You can explain, without looking:

1. The path a tap on "Add expense" takes from the screen to Firestore and back to the list, the dashboard and the budget alert.
2. Why `AuthUser` is a plain object and `date` is a string.
3. Why the login screen never calls `navigate`.
4. What `createSelector` buys you and when a plain selector is fine.
5. Which file you would change to replace Firebase with a REST API, and which files you would not touch.
6. Why `elapsedDays` is in a component and `selectDailyTotalsForMonth` is in a selector.
