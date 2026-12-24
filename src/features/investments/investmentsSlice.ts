/**
 * Holdings in Redux (lesson 54), the goals slice's shape: the list has exactly
 * two writers, `liveReceived` and `cacheRestored` (lesson 23); the write thunks
 * only toggle `saving`.
 */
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
import * as investmentsService from './investmentsService';
import type { Holding, HoldingInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface HoldingsState {
  items: Holding[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: HoldingsState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const addHolding = createAsyncThunk<Holding, HoldingInput, ThunkConfig>(
  'holdings/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await investmentsService.addHolding(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateHolding = createAsyncThunk<string, investmentsService.HoldingUpdate, ThunkConfig>(
  'holdings/update',
  async (update, { getState, rejectWithValue }) => {
    try {
      return await investmentsService.updateHolding(requireLedgerUid(getState()), update);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteHolding = createAsyncThunk<string, string, ThunkConfig>(
  'holdings/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await investmentsService.deleteHolding(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const holdingsSlice = createSlice({
  name: 'holdings',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<Holding[]>) {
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
          state.items = action.payload.holdings;
          state.status = 'cached';
        }
      })
      // Lesson 25: a ledger switch starts over, exactly like sign-out.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addHolding, updateHolding, deleteHolding), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addHolding, updateHolding, deleteHolding), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addHolding, updateHolding, deleteHolding), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save the investment.';
      });
  },
  selectors: {
    selectHoldings: (state) => state.items,
    selectHoldingsStatus: (state) => state.status,
    selectHoldingsSaving: (state) => state.saving,
  },
});

export const holdingsLive = {
  started: holdingsSlice.actions.liveStarted,
  received: holdingsSlice.actions.liveReceived,
  failed: holdingsSlice.actions.liveFailed,
};
export const { selectHoldings, selectHoldingsStatus, selectHoldingsSaving } = holdingsSlice.selectors;

export default holdingsSlice.reducer;
