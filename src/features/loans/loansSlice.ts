import { createAsyncThunk, createSlice, isFulfilled, isPending, isRejected } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { deleteAllLoans } from '@/features/settings/dataTools';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as loansService from './loansService';
import type { Loan, LoanInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface LoansState {
  items: Loan[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: LoansState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const fetchLoans = createAsyncThunk<Loan[], void, ThunkConfig>(
  'loans/fetch',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await loansService.fetchLoans(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const addLoan = createAsyncThunk<Loan, LoanInput, ThunkConfig>(
  'loans/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await loansService.addLoan(requireUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateLoan = createAsyncThunk<loansService.LoanUpdateResult, loansService.LoanUpdate, ThunkConfig>(
  'loans/update',
  async (update, { getState, rejectWithValue }) => {
    try {
      return await loansService.updateLoan(requireUid(getState()), update);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteLoan = createAsyncThunk<string, string, ThunkConfig>(
  'loans/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await loansService.deleteLoan(requireUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** Same template as accounts and recurring: by the sixth slice the shape should feel automatic. */
const loansSlice = createSlice({
  name: 'loans',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchLoans.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchLoans.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchLoans.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load your loans.';
      })
      .addCase(addLoan.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(updateLoan.fulfilled, (state, action) => {
        const existing = state.items.find((item) => item.id === action.payload.id);
        if (existing) Object.assign(existing, action.payload.changes);
      })
      .addCase(deleteLoan.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addCase(deleteAllLoans.fulfilled, (state) => {
        state.items = [];
      })
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addLoan, updateLoan, deleteLoan), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addLoan, updateLoan, deleteLoan), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addLoan, updateLoan, deleteLoan), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save the loan.';
      });
  },
  selectors: {
    selectLoans: (state) => state.items,
    selectLoansStatus: (state) => state.status,
    selectLoansSaving: (state) => state.saving,
    selectLoansError: (state) => state.error,
  },
});

export const { selectLoans, selectLoansStatus, selectLoansSaving, selectLoansError } = loansSlice.selectors;

export default loansSlice.reducer;
