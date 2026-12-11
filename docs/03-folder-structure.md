# 03 · Folder structure

## Two ways to organise a codebase

**By type** (what beginners do first):

```
src/
  components/   (every component in the app)
  screens/      (every screen)
  redux/        (every slice)
  services/     (every API call)
```

Works for 10 files. At 100 files, adding the "budgets" feature means touching four distant folders, and deleting it means hunting through all of them.

**By feature** (what this project does):

```
src/
  features/
    auth/        everything about signing in
    expenses/    everything about expenses
    settings/
```

Adding a feature = adding a folder. Deleting it = deleting the folder. A new teammate asked to "fix the expense list" knows exactly where to look.

Shared, truly generic things (a Button, the theme, the store) live outside `features/`.

## The full tree and the role of each folder

```
src/
  app/
    store.ts            configureStore + RootState/AppDispatch types
    hooks.ts            useAppDispatch / useAppSelector (pre-typed)

  components/           "dumb" UI with no knowledge of Redux or Firebase
    Button.tsx
    TextField.tsx
    Screen.tsx          safe area + keyboard avoidance + padding, used by every screen
    EmptyState.tsx
    LoadingScreen.tsx
    SetupRequiredScreen.tsx

  features/
    auth/
      types.ts          AuthUser, AuthStatus, Credentials
      authService.ts    the ONLY file importing firebase/auth
      authSlice.ts      state, thunks, reducers, selectors
      useAuthListener.ts bridges Firebase events into Redux
      screens/
        LoginScreen.tsx
        SignUpScreen.tsx
    expenses/
      types.ts          Expense, ExpenseInput, ExpenseCategory
      categories.ts     label / icon / colour per category
      expensesService.ts the ONLY file importing firebase/firestore
      expensesSlice.ts  state, thunks, reducers, basic selectors
      selectors.ts      derived data with createSelector
      components/
        ExpenseItem.tsx
      screens/
        ExpensesListScreen.tsx
        AddEditExpenseScreen.tsx
        StatsScreen.tsx
    settings/
      screens/
        SettingsScreen.tsx

  navigation/
    types.ts            param lists + global declaration
    AppTabs.tsx         bottom tabs (signed-in area)
    RootNavigator.tsx   auth switch + modal stack

  services/
    firebase.ts         lazy Firebase initialisation
    firebaseErrors.ts   error code -> friendly message

  theme/index.ts        colours, spacing, radius, typography
  types/                .d.ts augmentations
  utils/format.ts       pure helpers (currency, dates)
```

## The dependency rules

The arrows show who may import whom. Arrows only point downward.

```
   screens / components (React)
            │
            ▼
   slices / selectors (Redux)        ◀── navigation
            │
            ▼
   services (Firebase wrappers)
            │
            ▼
   firebase SDK / AsyncStorage
```

Concretely:

| File kind | May import | Must NOT import |
|---|---|---|
| `components/*` | theme, utils, react-native | Redux hooks, services, features |
| `features/*/screens` | components, hooks, slice, selectors, navigation types, theme, utils | `firebase/*` |
| `features/*/*Slice.ts` | its service, `firebaseErrors`, other slices' actions, `RootState` (type only) | React, components, screens |
| `features/*/*Service.ts` | `services/firebase`, `firebase/*`, its types | React, Redux |
| `services/*` | SDKs | anything in `features/` |

Why these rules matter:

- **Screens never import Firebase.** Swap Firestore for your own REST API later and only the two service files change.
- **Slices never import React.** They can be unit-tested with plain function calls: `reducer(state, action)`.
- **Components never import Redux.** `Button` works in any project; it has no idea what an expense is.

If you catch yourself breaking an arrow, that is the signal to move logic down a layer, usually into a service or a selector.

## Naming conventions used

| Thing | Convention | Example |
|---|---|---|
| Component / screen file | PascalCase, `.tsx` | `ExpenseItem.tsx` |
| Hook | `use` prefix, camelCase | `useAuthListener.ts` |
| Slice | `<feature>Slice.ts`, default-exports the reducer | `authSlice.ts` |
| Service | `<feature>Service.ts`, named exports | `expensesService.ts` |
| Selector | `select` prefix | `selectMonthTotal` |
| Thunk | verb phrase | `fetchExpenses`, `signOutUser` |
| Action (reducer) | past tense for events, verb for commands | `userChanged`, `clearAuthError` |
| Constants | UPPER_SNAKE | `EXPENSE_CATEGORIES`, `CATEGORY_META` |

## One screen per file, one slice per feature

Screens are the only place where the three worlds (Redux, navigation, UI) meet, so they are allowed to be a bit "fat". Everything else is small and single-purpose. If a screen grows past ~200 lines, extract a component (as we did with `ExpenseItem`) or a hook.
