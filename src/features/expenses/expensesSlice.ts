import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
  type PayloadAction,
} from '@reduxjs/toolkit';
import { cacheRestored } from '@/app/cacheActions';
import { ledgerSwitched } from '@/app/ledgerActions';
import { requireSynced } from '@/app/loadingSelectors';
// `import type` is erased at compile time, so this does NOT create a runtime
// circular dependency even though store.ts imports this file.
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as expensesService from './expensesService';
import type { ExpensesSnapshot } from './expensesService';
import { planImport } from './importParser';
import type { Transaction, TransactionInput } from './types';

/**
 * A status enum beats separate `loading` + `loaded` booleans: it is impossible
 * to be in the nonsense state { loading: true, loaded: true }.
 *
 * 'cached' (lesson 23) means the list came from the offline cache and the
 * first live snapshot is still on its way: fine to display, not fine to act
 * on (the recurring processor waits for 'succeeded').
 */
type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface ExpensesState {
  items: Transaction[];
  /** lifecycle of the live subscription */
  status: RequestStatus;
  error: string | null;
  /** true while an add / update / delete is in flight */
  mutating: boolean;
  /**
   * Audit H5: ids written on THIS phone that the server has not confirmed yet. While offline
   * they live only in the Firebase SDK's memory, so the list marks them "Not synced".
   */
  pendingIds: string[];
}

const initialState: ExpensesState = {
  items: [],
  status: 'idle',
  error: null,
  mutating: false,
  pendingIds: [],
};

// `state: RootState` lets thunks call getState() with full typing, so they
// can read the signed-in user's uid instead of every screen passing it in.
type ThunkConfig = { state: RootState; rejectValue: string };

/**
 * Write thunks (lesson 07). Since lesson 23 they no longer patch `items`:
 * the live snapshot does, immediately for local writes (latency compensation)
 * and again when the server confirms. The thunks only report success or
 * failure, which is what the form's spinner and error dialog need.
 */
export const addExpense = createAsyncThunk<Transaction, TransactionInput, ThunkConfig>(
  'expenses/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await expensesService.addExpense(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * Bulk add-or-replace from the notes importer (lesson 14). The thunk reads the
 * current items from state to decide which parsed rows replace existing ones,
 * so re-importing the same notes never duplicates anything.
 */
export const importExpenses = createAsyncThunk<expensesService.ImportResult, TransactionInput[], ThunkConfig>(
  'expenses/import',
  async (inputs, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      // Audit H8: the plan de-duplicates against the stored list, so a cached (stale) list would
      // re-add rows that already exist on the server. Wait for the first live snapshot.
      requireSynced(state.expenses.status, 'transactions');
      const plan = planImport(inputs, state.expenses.items);
      return await expensesService.upsertExpenses(requireLedgerUid(state), plan);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * Several NEW entries at once ("add many for one day"). Unlike importExpenses this does NOT
 * de-duplicate: two lines with the same name and amount are two real purchases.
 * One Firestore batch, so it is atomic and a single round trip.
 */
export const addExpenses = createAsyncThunk<expensesService.ImportResult, TransactionInput[], ThunkConfig>(
  'expenses/addMany',
  async (inputs, { getState, rejectWithValue }) => {
    try {
      return await expensesService.upsertExpenses(requireLedgerUid(getState()), { adds: inputs, updates: [] });
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateExpense = createAsyncThunk<
  expensesService.ExpenseUpdateResult,
  expensesService.ExpenseUpdate,
  ThunkConfig
>('expenses/update', async (update, { getState, rejectWithValue }) => {
  try {
    return await expensesService.updateExpense(requireLedgerUid(getState()), update);
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

export const deleteExpense = createAsyncThunk<string, string, ThunkConfig>(
  'expenses/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await expensesService.deleteExpense(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const expensesSlice = createSlice({
  name: 'expenses',
  initialState,
  reducers: {
    clearExpensesError(state) {
      state.error = null;
    },
    // ----- live data (lesson 23): the snapshot is the ONLY writer of `items` -----
    liveStarted(state) {
      // Cached rows stay visible; only a truly empty list shows a spinner.
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<ExpensesSnapshot>) {
      state.status = 'succeeded';
      state.items = action.payload.items;
      state.pendingIds = action.payload.pendingIds;
    },
    liveFailed(state, action: PayloadAction<string>) {
      state.status = 'failed';
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // ----- offline cache (lesson 23): disk is older than the network, so it only
      // fills in while the first snapshot is still on its way -----
      .addCase(cacheRestored, (state, action) => {
        if (state.status === 'idle' || state.status === 'loading') {
          state.items = action.payload.expenses;
          state.status = 'cached';
        }
      })
      // ----- cross-slice reaction: wipe cached data when the user signs out -----
      // One slice can listen to another slice's action. This is how we make
      // sure user B never sees user A's expenses on a shared device.
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => {
        if (!action.payload) return initialState;
        return state;
      })
      // ----- shared mutation flags -----
      .addMatcher(isPending(addExpense, addExpenses, importExpenses, updateExpense, deleteExpense), (state) => {
        state.mutating = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addExpense, addExpenses, importExpenses, updateExpense, deleteExpense), (state) => {
        state.mutating = false;
      })
      .addMatcher(
        isRejected(addExpense, addExpenses, importExpenses, updateExpense, deleteExpense),
        (state, action) => {
          state.mutating = false;
          state.error = action.payload ?? 'Could not save the expense.';
        },
      );
  },
  selectors: {
    selectExpenseItems: (state) => state.items,
    selectExpensesStatus: (state) => state.status,
    selectExpensesError: (state) => state.error,
    selectExpensesMutating: (state) => state.mutating,
    selectPendingExpenseIds: (state) => state.pendingIds,
  },
});

export const { clearExpensesError } = expensesSlice.actions;
/** The trio useLiveData needs; see useExpensesLoader. */
export const expensesLive = {
  started: expensesSlice.actions.liveStarted,
  received: expensesSlice.actions.liveReceived,
  failed: expensesSlice.actions.liveFailed,
};
export const {
  selectExpenseItems,
  selectExpensesStatus,
  selectExpensesError,
  selectExpensesMutating,
  selectPendingExpenseIds,
} = expensesSlice.selectors;

export default expensesSlice.reducer;
