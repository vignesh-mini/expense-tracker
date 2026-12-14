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
import * as goalsService from './goalsService';
import type { Goal, GoalInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface GoalsState {
  items: Goal[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: GoalsState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const addGoal = createAsyncThunk<Goal, GoalInput, ThunkConfig>(
  'goals/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await goalsService.addGoal(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateGoal = createAsyncThunk<goalsService.GoalUpdateResult, goalsService.GoalUpdate, ThunkConfig>(
  'goals/update',
  async (update, { getState, rejectWithValue }) => {
    try {
      return await goalsService.updateGoal(requireLedgerUid(getState()), update);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteGoal = createAsyncThunk<string, string, ThunkConfig>(
  'goals/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await goalsService.deleteGoal(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const goalsSlice = createSlice({
  name: 'goals',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<Goal[]>) {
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
          state.items = action.payload.goals;
          state.status = 'cached';
        }
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addGoal, updateGoal, deleteGoal), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addGoal, updateGoal, deleteGoal), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addGoal, updateGoal, deleteGoal), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save the goal.';
      });
  },
  selectors: {
    selectGoals: (state) => state.items,
    selectGoalsStatus: (state) => state.status,
    selectGoalsSaving: (state) => state.saving,
  },
});

export const goalsLive = {
  started: goalsSlice.actions.liveStarted,
  received: goalsSlice.actions.liveReceived,
  failed: goalsSlice.actions.liveFailed,
};
export const { selectGoals, selectGoalsStatus, selectGoalsSaving } = goalsSlice.selectors;

export default goalsSlice.reducer;
