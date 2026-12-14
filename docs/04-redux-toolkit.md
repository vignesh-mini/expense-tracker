# 04 · Redux Toolkit, end to end

Files covered: `src/app/store.ts`, `src/app/hooks.ts`, `src/features/auth/authSlice.ts`, `src/features/expenses/expensesSlice.ts`, `src/features/expenses/selectors.ts`

## Why global state at all?

React state (`useState`) belongs to one component. The moment two screens need the same data (the signed-in user, the list of expenses) you have three options:

1. **Lift state up** to a common parent and pass it down as props. Fine for two levels; a nightmare for ten ("prop drilling").
2. **React Context**. Good for rarely-changing values (theme, locale). Every consumer re-renders on any change, and async logic has no home.
3. **A store** (Redux, Zustand, MobX). State lives outside the component tree; any component subscribes to exactly the piece it needs.

Redux Toolkit is Redux with the boilerplate removed and the good practices built in.

### What goes into Redux, and what does not

| Put in Redux | Keep local (`useState`) |
|---|---|
| The current user | Text in a form field while typing |
| The expense list (shared by List and Stats) | Whether a dropdown is open |
| Request status / error for shared data | Scroll position |
| Anything two screens must agree on | Anything only one component cares about |

Look at `LoginScreen.tsx`: email and password are `useState`; `loading` and `error` come from Redux because the slice owns the request.

## Vocabulary

| Term | Meaning | In this project |
|---|---|---|
| **Store** | The single object holding all state | `store` in `app/store.ts` |
| **State** | A plain, serializable JS object | `{ auth: {...}, expenses: {...} }` |
| **Action** | A plain object describing an event: `{ type, payload }` | `{ type: 'auth/userChanged', payload: user }` |
| **Reducer** | `(state, action) => newState`, pure, no side effects | the functions inside `createSlice` |
| **Dispatch** | Send an action to the store | `dispatch(signIn(...))` |
| **Selector** | `(state) => value`, reads/derives data | `selectMonthTotal` |
| **Slice** | state + reducers + actions for one feature | `authSlice`, `expensesSlice` |
| **Thunk** | A function dispatched instead of an object; may be async | `fetchExpenses` |
| **Middleware** | Code that sees every action before reducers | thunk middleware (built in) |

## The store

```ts
export const store = configureStore({
  reducer: { auth: authReducer, expenses: expensesReducer },
});
```

`configureStore` adds, with no extra code:

- the thunk middleware (so `dispatch(fn)` works)
- Redux DevTools integration
- two **development-only checks**: one throws if a reducer mutates state, the other warns if you put a non-serializable value (Date, class instance, function) into state or an action

That second check is why `AuthUser` is a plain object copied from the Firebase `User`, and why dates are ISO strings instead of `Date`/`Timestamp` objects. Serializable state can be logged, persisted, replayed and diffed.

## Anatomy of a slice

```ts
const authSlice = createSlice({
  name: 'auth',                 // prefix for action types: 'auth/userChanged'
  initialState,
  reducers: {                   // synchronous updates; each becomes an action creator
    userChanged(state, action: PayloadAction<AuthUser | null>) {
      state.user = action.payload;          // looks like mutation...
      state.status = action.payload ? 'signedIn' : 'signedOut';
    },
  },
  extraReducers: (builder) => { ... },   // respond to actions from elsewhere (thunks)
  selectors: { selectAuthUser: (state) => state.user },
});

export const { userChanged } = authSlice.actions;
export default authSlice.reducer;
```

### "Mutation" inside reducers is safe thanks to Immer

Redux requires immutability: reducers must return a new object rather than editing the old one. Writing `{ ...state, user: { ...state.user, name } }` by hand is error-prone. RTK wraps every reducer in **Immer**, which records your "mutations" on a draft and produces a correctly updated immutable copy. So `state.items.unshift(expense)` in `expensesSlice.ts` is fine.

Two rules Immer imposes:

- Either mutate the draft **or** return a new value, never both.
- Returning `initialState` (as the sign-out case does) replaces the whole slice state.

## Async: `createAsyncThunk`

Reducers must be pure, so where does the network call go? Into a thunk.

> The `fetchExpenses` thunk below is the lesson-04 version. Since lesson 23 the list arrives through a live `onSnapshot` subscription instead (see `useLiveData`); the write thunks (`addExpense` and friends) still look exactly like this.

```ts
export const fetchExpenses = createAsyncThunk<Expense[], void, ThunkConfig>(
  'expenses/fetchAll',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await expensesService.fetchExpenses(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);
```

Dispatching it produces this sequence automatically:

```
dispatch(fetchExpenses())
   │
   ├─▶ { type: 'expenses/fetchAll/pending' }                  reducers set status = 'loading'
   │
   │      ...await Firestore...
   │
   ├─▶ { type: 'expenses/fetchAll/fulfilled', payload: [...] } reducers store the list
   │   or
   └─▶ { type: 'expenses/fetchAll/rejected',  payload: 'msg' } reducers store the error
```

Key points:

- **`rejectWithValue(msg)`** controls what `action.payload` is on failure. Without it you get a serialised `Error` under `action.error`, which is harder to show to users.
- **`getState()`** inside the thunk reads the current store, so screens do not need to pass the uid around. This needs the `state: RootState` entry in `ThunkConfig`.
- **The thunk returns a promise.** `await dispatch(addExpense(input)).unwrap()` resolves with the payload or **throws** the rejectValue, so screens can use plain `try/catch` (see `AddEditExpenseScreen.onSave`).

### `extraReducers`, `addCase` and `addMatcher`

```ts
extraReducers: (builder) => {
  builder
    .addCase(fetchExpenses.pending, (state) => { state.status = 'loading'; })
    .addCase(fetchExpenses.fulfilled, (state, action) => { state.items = action.payload; })
    // ...
    .addMatcher(isPending(addExpense, updateExpense, deleteExpense), (state) => {
      state.mutating = true;
    });
}
```

- `addCase(actionCreator, reducer)` handles exactly one action type.
- `addMatcher(predicate, reducer)` handles **any** action the predicate accepts. `isPending(a, b, c)` matches the pending action of any of those thunks. Three matchers replace nine near-duplicate cases.
- RTK enforces order: all `addCase` calls, then `addMatcher`, then an optional `addDefaultCase`.

### Cross-slice reactions

```ts
// in expensesSlice.ts
.addCase(userChanged, (state, action) => {
  if (!action.payload) return initialState;
  return state;
})
```

Any slice can respond to any action. The expenses slice does not know *why* the user changed; it just knows to wipe cached data on sign-out. This is one of Redux's superpowers: features react to each other's events without importing each other's internals.

## Selectors: reading state the right way

### Level 1: slice selectors

```ts
selectors: { selectAuthUser: (state) => state.user }
```

RTK 2 lets you declare selectors inside the slice. They receive the **root** state and reach into `state.auth` for you.

### Level 2: memoized, derived selectors

```ts
export const selectMonthTotal = createSelector([selectExpensesForMonth], (items) =>
  items.reduce((sum, item) => sum + item.amount, 0),
);
```

`createSelector(inputs, combiner)` re-runs `combiner` **only when an input's result changes**. Two benefits:

1. **Performance**: the per-category breakdown is computed once per data change, not on every render.
2. **Stable references**: a plain selector like `(state) => state.items.filter(...)` returns a *new array every call*. `useSelector` compares with `===`, sees a "new" value, and re-renders the component on every single dispatch. React-Redux even logs a warning: *"Selector returned a different result when called with the same parameters"*. Memoization fixes that.

### Level 3: selectors with arguments

```ts
const selectMonthArg = (_state: RootState, month: string) => month;
export const selectExpensesForMonth = createSelector(
  [selectAllExpenses, selectMonthArg],
  (items, month) => items.filter((item) => item.date.startsWith(month)),
);
// usage
const total = useAppSelector((state) => selectMonthTotal(state, month));
```

The second input selector just forwards the argument. The same selector powers the list header *and* the stats screen, so they can never show different numbers.

## Typed hooks

```ts
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

Create once, import everywhere. Now `useAppSelector((state) => state.auth.user)` autocompletes, and `dispatch(fetchExpenses())` type-checks (plain `useDispatch` does not know about thunks).

## Debugging

- **Redux DevTools**: open the React Native DevTools (`j` in the Expo terminal) and install the standalone Redux DevTools, or use Reactotron. You will see every action, its payload, and a state diff. This alone justifies Redux for many teams.
- **Log in a reducer** during development: `console.log('userChanged', action.payload)`. Reducers run synchronously, so the log order matches the action order.
- **Inspect a thunk result** in a screen: `const result = await dispatch(signIn(...)); console.log(result.type, result.payload)`.

## Real-world mapping

| In this app | In a production app |
|---|---|
| `auth` slice | Session, permissions, feature flags |
| `expenses` slice | A cart, a conversation list, a product catalogue |
| `status: 'idle' \| 'loading' \| ...` | The same pattern for every fetched collection |
| `userChanged` wipe | Clearing caches on logout, tenant switch |
| `selectMonthTotalsByCategory` | Dashboard aggregates, cart totals, unread counts |

## When Redux is the wrong tool

If almost all your state is *server data you fetch and cache*, a data-fetching library (RTK Query, which ships inside Redux Toolkit, or TanStack Query) handles loading/error/caching/refetching for you. You would still use slices for client-only state (auth, UI preferences). Exercise 7 in `09-exercises.md` walks through converting the expenses feature to RTK Query so you can compare.

## Self-test

1. What three actions does `dispatch(signIn(creds))` cause, and in what order?
2. Why is `Object.assign(existing, action.payload.changes)` acceptable inside a reducer?
3. Why does `selectAllExpenses` use `createSelector` even though it does no "expensive" work?
4. What happens to `state.expenses` when `userChanged(null)` is dispatched, and which file decides that?
