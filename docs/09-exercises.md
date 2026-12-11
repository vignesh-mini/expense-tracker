# 09 · Exercises

Each exercise names the files to touch and the concept it reinforces. Do them in order within a tier; tiers can be mixed. Run `npm run typecheck` after each one.

## Tier 1 · Warm-ups (30 min each)

### 1. Add a category
Add `'education'` to `EXPENSE_CATEGORIES`. Follow the compiler errors until it builds. Pick an Ionicons name from <https://icons.expo.fyi>.
*Reinforces: `as const` unions, `Record` exhaustiveness.*

### 2. Month navigation on Stats
Replace `currentMonthKey()` in `StatsScreen` with `useState` and add ‹ › buttons that move one month. Write a `shiftMonth(key, delta)` helper in `utils/format.ts`.
*Reinforces: parametrised selectors, pure helpers.*

### 3. Currency setting
Add `currency: 'INR' | 'USD' | 'EUR'` to a new `settings` slice with a `currencyChanged` reducer. Read it in `formatCurrency` callers. Persist it with AsyncStorage (load on launch, save on change) using a small `settingsService`.
*Reinforces: a new slice end-to-end, side effects outside reducers.*

## Tier 2 · Real features (1-3 h each)

### 4. Real-time updates with `onSnapshot`
Add `subscribeToExpenses(uid, cb)` to the service (sketch in lesson 07). Add an `expensesReceived(items)` reducer. Create `useExpensesListener()` modelled on `useAuthListener`, mount it in `AppTabs`. Remove the `items` updates from the add/update/delete `fulfilled` cases and the `fetchExpenses` effect. Open the Firestore console and edit a document: the app updates live.
*Reinforces: push vs pull, listener hooks, reducer simplification.*

### 5. Optimistic updates
For `deleteExpense`: remove the item in `pending`, and put it back in `rejected` (store a copy via `meta.arg` or a temporary `removed` map). Turn off Wi-Fi and delete to watch the rollback.
*Reinforces: thunk lifecycle, `action.meta.arg`, UX trade-offs.*

### 6. Monthly budget
New Firestore doc `users/{uid}/settings/budget` with `{ amount: number }`. New `budgetSlice` with `fetchBudget`/`saveBudget` thunks. Show a progress bar on the list header (spent / budget) that turns red past 100%. Update `firestore.rules` for the new path.
*Reinforces: a second feature folder, rules for a new path, a selector combining two slices.*

### 7. RTK Query instead of thunks
Create `expensesApi = createApi({ baseQuery: fakeBaseQuery(), endpoints: ... })` using `queryFn` to call the service functions, with `providesTags`/`invalidatesTags` for cache invalidation. Replace `useAppSelector(selectAllExpenses)` with `useGetExpensesQuery()`. Compare the amount of code.
*Reinforces: when a data-fetching layer beats hand-written thunks.*

### 8. Proper date picker
`npx expo install @react-native-community/datetimepicker` (included in Expo Go). Replace the text input with a picker; keep `date` as an ISO string in state.
*Reinforces: native modules in Expo Go, converting at the boundary.*

## Tier 3 · Engineering (half a day each)

### 9. Tests
`npx expo install jest-expo jest @testing-library/react-native --dev`. Write:
- `authSlice.test.ts`: `reducer(undefined, userChanged(null))` yields `status: 'signedOut'`.
- `selectors.test.ts`: `selectMonthTotalsByCategory` percentages sum to ~100.
- `LoginScreen.test.tsx`: pressing Sign in with empty fields shows both errors and does not dispatch.
Mock `authService` with `jest.mock`.
*Reinforces: why slices and services are separated; testable boundaries.*

### 10. Migrate to Expo Router
Follow the Expo Router docs. Map each navigator to a `_layout.tsx` and each screen to a route file. Keep every feature file untouched; only `src/navigation/` and `App.tsx` disappear.
*Reinforces: navigation concepts are portable; feature folders pay off.*

### 11. Performance pass
Swap `FlatList` for `@shopify/flash-list`. Add 500 fake expenses with a dev-only button. Profile with the React Native DevTools performance tab before and after.
*Reinforces: list virtualisation, measuring instead of guessing.*

### 12. Dark mode
Turn `theme/index.ts` into `lightColors`/`darkColors`, add a `useTheme()` hook reading `useColorScheme()`, and refactor `StyleSheet.create` calls into functions of the theme (or use a `createStyles(theme)` helper). Set `userInterfaceStyle: 'automatic'` in `app.json`.
*Reinforces: why tokens were centralised in lesson 01.*

### 13. Ship it
Create an Expo account, run `npx eas-cli@latest build --profile preview --platform android`, install the APK on your phone. Then `eas update` to push a JS change without rebuilding.
*Reinforces: the Expo release pipeline.*

## Stretch ideas

- Receipt photo per expense with `expo-image-picker` + Firebase Storage
- Recurring expenses (a `recurrence` field and a Cloud Function that materialises them monthly)
- Export the month as CSV with `expo-file-system` + `expo-sharing`
- Biometric lock on launch with `expo-local-authentication`
- Household sharing: a `households/{id}` collection with `members: [uid]` and rules that check membership

## How to know you have learned it

You can explain, without looking:

1. The path a tap on "Add expense" takes from the screen to Firestore and back to the list.
2. Why `AuthUser` is a plain object and `date` is a string.
3. Why the login screen never calls `navigate`.
4. What `createSelector` buys you and when a plain selector is fine.
5. Which file you would change to replace Firebase with a REST API, and which files you would not touch.
