/**
 * The emergency fund target (lesson 50): 3, 6 or 12 months. Device-local like
 * the language: a preference about how cautious YOU want to be, saved in
 * AsyncStorage by emergencyService and loaded once by useEmergencyTarget.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DEFAULT_TARGET, type EmergencyTarget } from './emergencyFund';

interface EmergencyState {
  target: EmergencyTarget;
  loaded: boolean;
}

const initialState: EmergencyState = { target: DEFAULT_TARGET, loaded: false };

const emergencySlice = createSlice({
  name: 'emergency',
  initialState,
  reducers: {
    emergencyTargetLoaded(state, action: PayloadAction<EmergencyTarget>) {
      state.target = action.payload;
      state.loaded = true;
    },
    emergencyTargetSet(state, action: PayloadAction<EmergencyTarget>) {
      state.target = action.payload;
    },
  },
  selectors: {
    selectEmergencyTarget: (state) => state.target,
    selectEmergencyTargetLoaded: (state) => state.loaded,
  },
});

export const { emergencyTargetLoaded, emergencyTargetSet } = emergencySlice.actions;
export const { selectEmergencyTarget, selectEmergencyTargetLoaded } = emergencySlice.selectors;
export default emergencySlice.reducer;
