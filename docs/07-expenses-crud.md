# 07 · Expenses: Firestore CRUD through Redux

Files covered: `src/features/expenses/*`

## The data model

```
Firestore
└─ users (collection)
   └─ {uid} (document; may be empty, it just anchors the sub-collection)
      └─ expenses (sub-collection)
         └─ {autoId} (document)
            title:     "Lunch with team"
            amount:    450
            category:  "food"
            date:      "2025-12-10"
            note:      ""
            createdAt: "2025-12-10T07:21:33.120Z"
            updatedAt: "2025-12-10T07:21:33.120Z"
```

Design decisions, each with a reason:

| Decision | Why |
|---|---|
| Sub-collection per user, not a global `expenses` collection with a `userId` field | Security rules become one line; no composite indexes; per-user deletion is trivial |
| `date` as `"YYYY-MM-DD"` string | Sorts correctly as text, serializable for Redux, no timezone surprises for a calendar day |
| `createdAt`/`updatedAt` as ISO strings, not Firestore `Timestamp` | Timestamps are class instances and would trip Redux's serializability check. Production apps often use `serverTimestamp()` and convert in the service layer; that is exercise 4 |
| `amount` as a number in major units (450 = ₹450) | Simple for learning. Finance apps store minor units (paise/cents) as integers to avoid float rounding; the form already rounds to 2 dp |
| `note` always a string (maybe empty) | Firestore rejects `undefined` values; an empty string is safe |

## The service layer (`expensesService.ts`)

The Firestore API in one table:

| Function | Purpose | Used in |
|---|---|---|
| `collection(db, 'users', uid, 'expenses')` | Reference to the sub-collection | all |
| `doc(collectionRef, id)` | Reference to one document | update, delete |
| `addDoc(ref, data)` | Create with an auto-generated id | add |
| `getDocs(query(ref, orderBy('date', 'desc')))` | Read many, sorted | fetch |
| `updateDoc(docRef, patch)` | Merge fields into an existing doc | update |
| `deleteDoc(docRef)` | Delete | delete |

Also note `toExpense(snapshot)`: Firestore gives you an untyped `DocumentData`. Converting with defaults (`String(data.title ?? '')`) means an old or malformed document cannot crash a screen with "undefined is not an object". Convert at the boundary, trust the types inside.

## The slice: four thunks, one list

```
fetchExpenses()      → items = payload           status: idle → loading → succeeded | failed
addExpense(input)    → items.unshift(payload)    mutating: true → false
updateExpense({id, changes}) → Object.assign(found, changes)
deleteExpense(id)    → items.filter(...)
```

### Why update the cached list instead of refetching

After `addDoc` succeeds we already know the full document (we built it, and Firestore gave us the id). Inserting it into `items` locally:

- saves a network round-trip and a Firestore read (which costs money at scale)
- updates the UI instantly
- keeps the list screen and the stats screen in sync, because both derive from `items`

This is a **pessimistic update**: wait for the server, then update state. The alternative, **optimistic update** (update state first, roll back on failure), feels even faster and is exercise 5.

### `getState()` inside thunks

Every thunk calls `requireUid(getState())`. Screens dispatch `addExpense(input)` without knowing anything about users. If you later support "shared household" expenses, only the thunk changes.

### Status vs mutating

The list fetch has a four-state `status`; mutations share a single `mutating` boolean. Why not one flag? Because they overlap: you can be saving a new expense while pull-to-refresh is loading. Separate flags, separate spinners.

## Selectors: all math in one place

`selectors.ts` is where "this month", totals and per-category breakdowns live. Screens never call `.reduce` or `.filter`. If a product manager asks for "exclude refunds from totals", you change one selector and every screen updates.

The month argument pattern:

```ts
useAppSelector((state) => selectMonthTotal(state, '2025-12'))
```

Change the hard-coded `currentMonthKey()` in `StatsScreen` to a `useState` month and you have month navigation (exercise 2).

## The screens

### `ExpensesListScreen`: the list

- `FlatList` renders only the rows on screen. For very long lists, `FlashList` from Shopify is a drop-in upgrade (exercise 11).
- `keyExtractor` gives React a stable identity per row so edits do not remount rows.
- `ExpenseItem` is wrapped in `memo`, and `openExpense`/`renderItem` are wrapped in `useCallback`, so editing one expense re-renders one row.
- `ListHeaderComponent` holds the month summary so it scrolls with the list.
- `refreshControl` gave pull-to-refresh for free (removed in lesson 23: the list became live, so there is nothing to refresh).
- The `useEffect` fetches only when `status === 'idle'`, which is true on first mount and again after sign-out resets the slice.

### `AddEditExpenseScreen`: one form, two modes

- Mode is decided by `route.params?.expenseId`. Edit mode pre-fills from Redux via `selectExpenseById`.
- Inputs stay **strings** while typing (`amount: '12.5'`) and are parsed once in `validate()`. Parsing on every keystroke fights the user ("12." becomes 12).
- `validate()` returns either a clean `ExpenseInput` or `null`, and sets per-field errors. The return type makes it impossible to save unvalidated data.
- Saving uses `.unwrap()` so success navigates back and failure shows a dialog (`dialog.alert`, lesson 12), with ordinary `try/catch`.
- Delete asks for confirmation with `dialog.confirm({ destructive: true })`, which resolves to a boolean, so the delete reads as sequential code rather than a callback.

### `StatsScreen`: zero logic

It maps `selectMonthTotalsByCategory` to rows with a percentage bar. The bar is a plain `View` with `width: '42%'`. No chart library needed for a first version.

## Real-time instead of fetch (preview)

Firestore can push changes to you:

```ts
export function subscribeToExpenses(uid: string, onChange: (items: Expense[]) => void) {
  const q = query(expensesCollection(uid), orderBy('date', 'desc'));
  return onSnapshot(q, (snapshot) => onChange(snapshot.docs.map(toExpense)));
}
```

Wire it like the auth listener: a hook subscribes on mount, dispatches a plain `expensesReceived(items)` reducer action on every change, and unsubscribes on unmount. The add/update/delete thunks then no longer need to touch `items`; the snapshot does it. This is exercise 4, and it is how most production Firebase apps work.

## Offline behaviour

The Firebase JS SDK in React Native keeps an in-memory cache only, so reads fail without a connection and writes queue until reconnect. React Native Firebase (native) adds a persistent disk cache. Good to know before promising "works offline".

## Self-test

1. Why does `addExpense.fulfilled` use `unshift` rather than `push`? What does `selectAllExpenses` do about ordering anyway?
2. What would go wrong if `note` were allowed to be `undefined`?
3. Where would you enforce "amount must be positive" so that even a modified client cannot bypass it? (Hint: Firestore rules can validate `request.resource.data`.)
4. Both the list and stats screens dispatch `fetchExpenses` when `status === 'idle'`. Why does this not cause a double fetch?

## Later additions

**Lesson 11.** `selectors.ts` grew period filters (`selectExpensesForYear`, `selectExpensesForDate`), time series for charts (`selectDailyTotalsForMonth`, `selectMonthlyTotalsForYear`), day grouping for the list (`selectMonthSections`) and a month-over-month comparison. All of them remain pure functions of `state.expenses.items`; nothing new is stored. `requireUid` moved to `src/app/requireUid.ts` so the budget thunks can share it.

**Native date picker (`src/components/DateField.tsx`).** The date text input became a tappable field that opens the platform picker from `@react-native-community/datetimepicker` (bundled in Expo Go). Android uses the library's imperative API, `DateTimePickerAndroid.open(...)`, which shows a dialog without rendering anything; iOS renders the `<DateTimePicker display="inline" />` component under the field. Both call `onValueChange(event, date)`. The component converts at the boundary: ISO string in, `Date` to the picker, `toISODate(date)` back out, so the form, the slice and Firestore never see a `Date` object. The amount became the hero field (big, keyboard open on mount) and categories became a tile grid; both are taps instead of typing.

**Three more categories: groceries, vegetables, savings.** Added exactly as exercise 1 describes: one entry in `EXPENSE_CATEGORIES`, one in `CATEGORY_META`, and the compiler pointed at everything else (nothing, as it turned out: the picker grid, the budget form, the dashboard and the chart all iterate the array). Note that "Savings" is money set aside, not spent, yet it counts toward the month total like any other category. Treating it differently is a stretch idea in lesson 09. Lesson 13 then opens the category set to user-defined ones.

**Three more: petrol, fruits, investment.** Same recipe again, with one rule worth remembering: **a category key is a storage format.** "Fruits & vegetables" became two tiles, but the old key `vegetables` was kept (now labelled "Vegetables") and only `fruits` is new. Renaming the key would have orphaned every expense already saved under it; relabelling it costs nothing. Petrol was split out of Transport and Investment out of Savings because they are the two lines people most want to cap separately. The importer's keyword rules moved with them (lesson 14).

**One more: non-veg.** Same recipe: one key in `EXPENSE_CATEGORIES`, one entry in `CATEGORY_META`, and the compiler found nothing else to change because every picker iterates the array. The importer gets a `nonveg` rule placed before `groceries`, so "chicken 1kg" and "fish" now land there instead of in groceries. Old expenses already saved as groceries keep their category; only new imports are affected.

**Top spending card.** The Expenses screen shows the month's three biggest spending categories under the summary: `selectMonthTopCategories` reuses `summarizeByCategory` (the same ranking the dashboard uses) over `selectSpendingForMonth`, so set-aside money like savings never outranks real spending. `TopCategoriesCard` highlights #1 with its category tint and a "Most spent" pill; tapping a row pushes `CategoryExpenses` (the dashboard's drill-down screen, reused as is) with the viewed month as `period`. No new maths lives in the component.

**Add many for one day.** `AddMultipleExpensesScreen` picks the date and account once, then takes one line per purchase (name, amount, a category chip strip). Blank lines are ignored, a half-filled line is flagged. Saving calls the new `addExpenses` thunk, which reuses `upsertExpenses` (one Firestore batch, atomic) with only `adds`. It deliberately skips `planImport`'s de-duplication: two identical lines are two real purchases. Reach it from the small layers button above the + on Expenses, or "Add several for one day" on the new-expense form.

**Keeping the multi-line screen short.** The first version spent ~110px and a four-row category grid on every line. The compact one has a dark hero card (live total + one date, via `DateField compact`, a small pill) and ONE white card holding every line as a single ~52px row: a category pill that unfolds its choices inline (only one dropdown open at a time), the name, a narrow amount box. A new line grabs the keyboard and starts with the previous line's category. Rule of thumb: when a form repeats a block N times, make the block one line and move the rare choice (category) behind a tap.

**The single expense form got the same treatment.** A dark hero card holds the amount (38px, down from 48) and the date (`DayChips`: Today / Yesterday / a date pill, replacing the full date field plus two chips). One white card holds the category pill + title on line 1 and the note on line 2, with the choices unfolding inline (`CategoryPill` / `CategoryChoices`, shared with the add-many screen). The secondary actions (Add several, Repeat monthly, Delete) became small buttons in one wrapping row. Behaviour is unchanged: same validation, same thunks, same kinds (expense, income, transfer).

**Paid-by filter inside Spent.** Choosing the Spent chip on the Expenses list shows a second row of chips: one per ACCOUNT that has spending that month (two credit cards show as two chips, e.g. "HDFC Regalia" and "SBI Card"), each with its total and the account type's icon and colour, plus "Not tracked" for entries with no account. `paymentMethods.ts` is pure and tested (`methodOf`, `summarizeByMethod`); the list only adds one more condition to its `matches()` filter. The choice resets when the kind or the month changes, because the available accounts change with them.
