/**
 * Component-test helpers (lesson 33). Not a test file itself: it lives outside
 * every __tests__ folder, so Jest never runs it on its own.
 *
 * `seedStore` builds a REAL store (the app's reducers, via makeStore) and
 * feeds it the way the app does at runtime: a signed-in user, then the live
 * snapshots. Tests therefore exercise the same selectors and thunks as the
 * app; only the Firestore service functions are mocked, per test file.
 *
 * `renderWithProviders` (async, like RNTL 14's `render`) wraps a component in what App.tsx provides (Redux,
 * safe-area insets, the dialog and toast hosts). Navigation is NOT here: a
 * test that needs it mocks `useNavigation` or passes a fake `navigation` prop,
 * which keeps each test explicit about where a tap is supposed to go.
 */
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { makeStore } from '@/app/store';
import { DialogProvider } from '@/components/dialog';
import { ToastProvider } from '@/components/toast';
import { accountsLive } from '@/features/accounts/accountsSlice';
import type { Account, AccountType } from '@/features/accounts/types';
import { userChanged } from '@/features/auth/authSlice';
import { categoriesLive } from '@/features/categories/categoriesSlice';
import { expensesLive } from '@/features/expenses/expensesSlice';
import type { Transaction } from '@/features/expenses/types';

export type TestStore = ReturnType<typeof makeStore>;

/** Without these the safe-area provider renders nothing until it measures, which never happens in Jest. */
const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

export function seedStore({
  accounts = [],
  transactions = [],
  pendingIds = [],
}: { accounts?: Account[]; transactions?: Transaction[]; pendingIds?: string[] } = {}): TestStore {
  const store = makeStore();
  store.dispatch(
    userChanged({ uid: 'u1', email: 'test@example.com', displayName: 'Test', emailVerified: true, createdAt: null }),
  );
  store.dispatch(accountsLive.received(accounts));
  store.dispatch(expensesLive.received({ items: transactions, pendingIds }));
  store.dispatch(categoriesLive.received({ items: [], hidden: [] }));
  return store;
}

/** RNTL 14 renders asynchronously (React 19), so this is awaited like `render` itself. */
export async function renderWithProviders(ui: ReactElement, store: TestStore = seedStore()) {
  return {
    store,
    ...(await render(
      <Provider store={store}>
        <SafeAreaProvider initialMetrics={METRICS}>
          <DialogProvider>
            <ToastProvider>{ui}</ToastProvider>
          </DialogProvider>
        </SafeAreaProvider>
      </Provider>,
    )),
  };
}

/** A minimal account; only what the balance maths and the pickers read. */
export function account(id: string, type: AccountType, openingBalance = 0, name = id): Account {
  return { id, name, type, openingBalance, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '' };
}

/** A minimal transaction. */
export function transaction(overrides: Partial<Transaction> & { id: string }): Transaction {
  return {
    kind: 'expense',
    title: overrides.id,
    amount: 100,
    category: 'food',
    date: '2026-12-21',
    note: '',
    accountId: null,
    toAccountId: null,
    createdAt: '2026-12-21T10:00:00.000Z',
    updatedAt: '',
    ...overrides,
  } as Transaction;
}
