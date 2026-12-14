import { createAsyncThunk, createSlice, isFulfilled, isPending, isRejected } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { deleteAllGoals } from '@/features/settings/dataTools';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as goalsService from './goalsService';
import type { Goal, GoalInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface GoalsState {
  items: Goal[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: GoalsState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const fetchGoals = createAsyncThunk<Goal[], void, ThunkConfig>(
  'goals/fetch',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await goalsService.fetchGoals(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const addGoal = createAsyncThunk<Goal, GoalInput, ThunkConfig>(
  'goals/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await goalsService.addGoal(requireUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateGoal = createAsyncThunk<goalsService.GoalUpdateResult, goalsService.GoalUpdate, ThunkConfig>(
  'goals/update',
  async (update, { getState, rejectWithValue }) => {
    try {
      return await goalsService.updateGoal(requireUid(getState()), update);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteGoal = createAsyncThunk<string, string, ThunkConfig>(
  'goals/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await goalsService.deleteGoal(requireUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const goalsSlice = createSlice({
  name: 'goals',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGoals.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchGoals.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchGoals.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load your goals.';
      })
      .addCase(addGoal.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(updateGoal.fulfilled, (state, action) => {
        const existing = state.items.find((item) => item.id === action.payload.id);
        if (existing) Object.assign(existing, action.payload.changes);
      })
      .addCase(deleteGoal.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      // Data tools (lesson 20) wipe goals in one go; the slice just reflects it.
      .addCase(deleteAllGoals.fulfilled, (state) => {
        state.items = [];
      })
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

export const { selectGoals, selectGoalsStatus, selectGoalsSaving } = goalsSlice.selectors;

export default goalsSlice.reducer;
