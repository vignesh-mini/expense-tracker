/**
 * The budget slice: the same shape as expensesSlice, just smaller. If you can
 * read expensesSlice.ts, nothing here is new; that is the point of a
 * consistent pattern. Compare the two side by side.
 */
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { cacheRestored } from '@/app/cacheActions';
import { ledgerSwitched } from '@/app/ledgerActions';
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as budgetService from './budgetService';
import { EMPTY_BUDGET, type Budget } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface BudgetState {
  budget: Budget;
  /** lifecycle of the live subscription */
  status: RequestStatus;
  error: string | null;
  /** true while a save is in flight */
  saving: boolean;
}

const initialState: BudgetState = {
  budget: EMPTY_BUDGET,
  status: 'idle',
  error: null,
  saving: false,
};

type ThunkConfig = { state: RootState; rejectValue: string };

export const saveBudget = createAsyncThunk<Budget, Budget, ThunkConfig>(
  'budget/save',
  async (budget, { getState, rejectWithValue }) => {
    try {
      return await budgetService.saveBudget(requireLedgerUid(getState()), budget);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const budgetSlice = createSlice({
  name: 'budget',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<Budget>) {
      state.status = 'succeeded';
      state.budget = action.payload;
    },
    liveFailed(state, action: PayloadAction<string>) {
      state.status = 'failed';
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(cacheRestored, (state, action) => {
        if (state.status === 'idle' || state.status === 'loading') {
          state.budget = action.payload.budget;
          state.status = 'cached';
        }
      })
      .addCase(saveBudget.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      // The saved budget arrives through the live snapshot, not through this action.
      .addCase(saveBudget.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(saveBudget.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save your budget.';
      })
      // Same cross-slice reaction as expenses: forget everything on sign-out.
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectBudget: (state) => state.budget,
    selectBudgetStatus: (state) => state.status,
    selectBudgetSaving: (state) => state.saving,
    selectBudgetError: (state) => state.error,
  },
});

export const budgetLive = {
  started: budgetSlice.actions.liveStarted,
  received: budgetSlice.actions.liveReceived,
  failed: budgetSlice.actions.liveFailed,
};
export const { selectBudget, selectBudgetStatus, selectBudgetSaving, selectBudgetError } = budgetSlice.selectors;

export default budgetSlice.reducer;
