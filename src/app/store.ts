/**
 * The Redux store: the single JavaScript object that holds ALL shared app state.
 *
 * Think of it as the "database" of your UI. Screens never mutate it directly;
 * they *dispatch actions* (plain objects describing what happened) and
 * *reducers* decide how state changes in response.
 *
 * configureStore() from Redux Toolkit wires up, for free:
 *   - the Redux DevTools extension (inspect every action in dev)
 *   - the `thunk` middleware (lets us dispatch async functions)
 *   - dev-only checks that catch accidental state mutation and
 *     non-serializable values (e.g. Date objects or Firestore Timestamps)
 */
import { configureStore } from '@reduxjs/toolkit';
import accountsReducer from '@/features/accounts/accountsSlice';
import authReducer from '@/features/auth/authSlice';
import budgetReducer from '@/features/budgets/budgetSlice';
import categoriesReducer from '@/features/categories/categoriesSlice';
import expensesReducer from '@/features/expenses/expensesSlice';
import goalsReducer from '@/features/goals/goalsSlice';
import householdReducer from '@/features/household/householdSlice';
import loansReducer from '@/features/loans/loansSlice';
import notificationsReducer from '@/features/notifications/notificationsSlice';
import profileReducer from '@/features/profile/profileSlice';
import recurringReducer from '@/features/recurring/recurringSlice';

export const store = configureStore({
  reducer: {
    // The keys here define the SHAPE of the state tree:
    //   state.auth     -> managed by authSlice
    //   state.expenses -> managed by expensesSlice
    auth: authReducer,
    expenses: expensesReducer,
    //   state.budget   -> managed by budgetSlice (lesson 10)
    budget: budgetReducer,
    //   state.categories -> managed by categoriesSlice (lesson 13)
    categories: categoriesReducer,
    //   state.accounts -> managed by accountsSlice (lesson 15)
    accounts: accountsReducer,
    //   state.notifications -> managed by notificationsSlice (lesson 16, device-local)
    notifications: notificationsReducer,
    //   state.recurring -> managed by recurringSlice (lesson 18)
    recurring: recurringReducer,
    //   state.loans -> managed by loansSlice (lesson 19)
    loans: loansReducer,
    //   state.goals -> managed by goalsSlice (lesson 21)
    goals: goalsReducer,
    //   state.household -> managed by householdSlice (lesson 25): which ledger is shown, who shares it
    household: householdReducer,
    //   state.profile -> managed by profileSlice (lesson 27): the user's photo
    profile: profileReducer,
  },
});

// Infer types FROM the store instead of writing them by hand, so they can
// never drift out of sync when you add a new slice.
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
/** The store itself, for code that subscribes to it outside React (the offline cache, lesson 23). */
export type AppStore = typeof store;
