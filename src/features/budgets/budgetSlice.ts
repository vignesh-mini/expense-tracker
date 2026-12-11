/**
 * The budget slice: the same shape as expensesSlice, just smaller. If you can
 * read expensesSlice.ts, nothing here is new; that is the point of a
 * consistent pattern. Compare the two side by side.
 */
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as budgetService from './budgetService';
import { EMPTY_BUDGET, type Budget } from './types';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface BudgetState {
  budget: Budget;
  /** lifecycle of the initial fetch */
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

export const fetchBudget = createAsyncThunk<Budget, void, ThunkConfig>(
  'budget/fetch',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await budgetService.fetchBudget(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const saveBudget = createAsyncThunk<Budget, Budget, ThunkConfig>(
  'budget/save',
  async (budget, { getState, rejectWithValue }) => {
    try {
      return await budgetService.saveBudget(requireUid(getState()), budget);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const budgetSlice = createSlice({
  name: 'budget',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchBudget.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchBudget.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.budget = action.payload;
      })
      .addCase(fetchBudget.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load your budget.';
      })
      .addCase(saveBudget.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(saveBudget.fulfilled, (state, action) => {
        state.saving = false;
        state.status = 'succeeded';
        state.budget = action.payload;
      })
      .addCase(saveBudget.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save your budget.';
      })
      // Same cross-slice reaction as expenses: forget everything on sign-out.
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectBudget: (state) => state.budget,
    selectBudgetStatus: (state) => state.status,
    selectBudgetSaving: (state) => state.saving,
    selectBudgetError: (state) => state.error,
  },
});

export const { selectBudget, selectBudgetStatus, selectBudgetSaving, selectBudgetError } = budgetSlice.selectors;

export default budgetSlice.reducer;
