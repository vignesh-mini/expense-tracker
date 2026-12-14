import { createAsyncThunk, createSlice, isFulfilled, isPending, isRejected } from '@reduxjs/toolkit';
// `import type` is erased at compile time, so this does NOT create a runtime
// circular dependency even though store.ts imports this file.
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { processRecurring } from '@/features/recurring/recurringSlice';
import { deleteTransactionsOfKinds } from '@/features/settings/dataTools';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as expensesService from './expensesService';
import { planImport } from './importParser';
import type { Transaction, TransactionInput } from './types';

/**
 * A status enum beats separate `loading` + `loaded` booleans: it is impossible
 * to be in the nonsense state { loading: true, loaded: true }.
 */
type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface ExpensesState {
  items: Transaction[];
  /** lifecycle of the LIST fetch */
  status: RequestStatus;
  error: string | null;
  /** true while an add / update / delete is in flight */
  mutating: boolean;
}

const initialState: ExpensesState = {
  items: [],
  status: 'idle',
  error: null,
  mutating: false,
};

// `state: RootState` lets thunks call getState() with full typing, so they
// can read the signed-in user's uid instead of every screen passing it in.
type ThunkConfig = { state: RootState; rejectValue: string };

export const fetchExpenses = createAsyncThunk<Transaction[], void, ThunkConfig>(
  'expenses/fetchAll',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await expensesService.fetchExpenses(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const addExpense = createAsyncThunk<Transaction, TransactionInput, ThunkConfig>(
  'expenses/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await expensesService.addExpense(requireUid(getState()), input);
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
      const plan = planImport(inputs, state.expenses.items);
      return await expensesService.upsertExpenses(requireUid(state), plan);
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
    return await expensesService.updateExpense(requireUid(getState()), update);
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

export const deleteExpense = createAsyncThunk<string, string, ThunkConfig>(
  'expenses/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await expensesService.deleteExpense(requireUid(getState()), id);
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
  },
  extraReducers: (builder) => {
    builder
      // ----- list fetch lifecycle -----
      .addCase(fetchExpenses.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load expenses.';
      })
      // ----- mutations: update the cached list so no refetch is needed -----
      .addCase(addExpense.fulfilled, (state, action) => {
        state.items.unshift(action.payload); // Immer makes this "mutation" safe
      })
      .addCase(importExpenses.fulfilled, (state, action) => {
        state.items.unshift(...action.payload.added);
        for (const { id, changes } of action.payload.updated) {
          const existing = state.items.find((item) => item.id === id);
          if (existing) Object.assign(existing, changes);
        }
      })
      .addCase(updateExpense.fulfilled, (state, action) => {
        const existing = state.items.find((item) => item.id === action.payload.id);
        if (existing) Object.assign(existing, action.payload.changes);
      })
      .addCase(deleteExpense.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      // ----- cross-slice reaction: rules that came due created transactions (lesson 18) -----
      .addCase(processRecurring.fulfilled, (state, action) => {
        state.items.unshift(...action.payload.added);
      })
      .addCase(deleteTransactionsOfKinds.fulfilled, (state, action) => {
        const removed = new Set(action.payload);
        state.items = state.items.filter((item) => !removed.has(item.id));
      })
      // ----- cross-slice reaction: wipe cached data when the user signs out -----
      // One slice can listen to another slice's action. This is how we make
      // sure user B never sees user A's expenses on a shared device.
      .addCase(userChanged, (state, action) => {
        if (!action.payload) return initialState;
        return state;
      })
      // ----- shared mutation flags -----
      .addMatcher(isPending(addExpense, importExpenses, updateExpense, deleteExpense), (state) => {
        state.mutating = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addExpense, importExpenses, updateExpense, deleteExpense), (state) => {
        state.mutating = false;
      })
      .addMatcher(isRejected(addExpense, importExpenses, updateExpense, deleteExpense), (state, action) => {
        state.mutating = false;
        state.error = action.payload ?? 'Could not save the expense.';
      });
  },
  selectors: {
    selectExpenseItems: (state) => state.items,
    selectExpensesStatus: (state) => state.status,
    selectExpensesError: (state) => state.error,
    selectExpensesMutating: (state) => state.mutating,
  },
});

export const { clearExpensesError } = expensesSlice.actions;
export const { selectExpenseItems, selectExpensesStatus, selectExpensesError, selectExpensesMutating } =
  expensesSlice.selectors;

export default expensesSlice.reducer;
