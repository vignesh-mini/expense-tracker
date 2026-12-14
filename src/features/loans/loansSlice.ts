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
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as loansService from './loansService';
import type { Loan, LoanInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface LoansState {
  items: Loan[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: LoansState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const addLoan = createAsyncThunk<Loan, LoanInput, ThunkConfig>(
  'loans/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await loansService.addLoan(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateLoan = createAsyncThunk<loansService.LoanUpdateResult, loansService.LoanUpdate, ThunkConfig>(
  'loans/update',
  async (update, { getState, rejectWithValue }) => {
    try {
      return await loansService.updateLoan(requireLedgerUid(getState()), update);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteLoan = createAsyncThunk<string, string, ThunkConfig>(
  'loans/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await loansService.deleteLoan(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** Same template as accounts and recurring: by the sixth slice the shape should feel automatic. */
const loansSlice = createSlice({
  name: 'loans',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<Loan[]>) {
      state.status = 'succeeded';
      state.items = action.payload;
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
          state.items = action.payload.loans;
          state.status = 'cached';
        }
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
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

export const loansLive = {
  started: loansSlice.actions.liveStarted,
  received: loansSlice.actions.liveReceived,
  failed: loansSlice.actions.liveFailed,
};
export const { selectLoans, selectLoansStatus, selectLoansSaving, selectLoansError } = loansSlice.selectors;

export default loansSlice.reducer;
