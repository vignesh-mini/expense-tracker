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
import { combineReducers, configureStore } from '@reduxjs/toolkit';
import accountsReducer from '@/features/accounts/accountsSlice';
import appLockReducer from '@/features/appLock/appLockSlice';
import authReducer from '@/features/auth/authSlice';
import budgetReducer from '@/features/budgets/budgetSlice';
import categoriesReducer from '@/features/categories/categoriesSlice';
import expensesReducer from '@/features/expenses/expensesSlice';
import goalsReducer from '@/features/goals/goalsSlice';
import holdingsReducer from '@/features/investments/investmentsSlice';
import householdReducer from '@/features/household/householdSlice';
import languageReducer from '@/i18n/languageSlice';
import loansReducer from '@/features/loans/loansSlice';
import notificationsReducer, { notificationAdded } from '@/features/notifications/notificationsSlice';
import profileReducer from '@/features/profile/profileSlice';
import recurringReducer from '@/features/recurring/recurringSlice';
import smsInboxReducer from '@/features/sms/smsInboxSlice';
import repeatsReducer from '@/features/recurring/repeatsSlice';
import emergencyReducer from '@/features/accounts/emergencySlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import { setLateWriteHandler } from '@/services/writes';

export const rootReducer = combineReducers({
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
  //   state.holdings -> investments, live from users/{uid}/holdings (lesson 54)
  holdings: holdingsReducer,
  //   state.household -> managed by householdSlice (lesson 25): which ledger is shown, who shares it
  household: householdReducer,
  //   state.profile -> managed by profileSlice (lesson 27): the user's photo
  profile: profileReducer,
  //   state.language -> the UI language (lesson 35, device-local, survives sign-out)
  language: languageReducer,
  //   state.appLock -> App lock on/off and locked now (lesson 36, device-local, survives sign-out)
  appLock: appLockReducer,
  //   state.smsInbox -> bank SMS waiting to be checked (lesson 40, device-local)
  smsInbox: smsInboxReducer,
  //   state.repeats -> suggestions waved away as "Not a repeat" (lesson 43, device-local per ledger)
  repeats: repeatsReducer,
  //   state.emergency -> the emergency fund target in months (lesson 50, device-local)
  emergency: emergencyReducer,
});

/**
 * A FACTORY as well as the app's one store: component tests (lesson 33) build
 * a fresh store per test from the same real reducers, optionally preloaded, so
 * no test leaks state into the next and nothing is mocked that the app uses.
 */
export function makeStore(preloadedState?: Partial<ReturnType<typeof rootReducer>>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

export const store = makeStore();

/**
 * Lesson 29 / audit L3: a write that the server rejects AFTER `queued` stopped waiting can no
 * longer reach the form that made it. The services cannot import the store (the store imports
 * them), so writes.ts exposes a hook and the store, the one place that knows how to dispatch,
 * installs it here: the rejection becomes a danger notification in the bell on Home.
 */
setLateWriteHandler((error) => {
  store.dispatch(
    notificationAdded({
      title: 'A change did not sync',
      body: toErrorMessage(error),
      tone: 'danger',
      icon: 'cloud-offline-outline',
    }),
  );
});

// Infer types FROM the store instead of writing them by hand, so they can
// never drift out of sync when you add a new slice.
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
/** The store itself, for code that subscribes to it outside React (the offline cache, lesson 23). */
export type AppStore = typeof store;
