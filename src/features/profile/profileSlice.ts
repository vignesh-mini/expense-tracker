/**
 * The profile slice (lesson 27): the signed-in user's photo, live from
 * users/{uid}/settings/profile. Same shape as budgetSlice: the live
 * subscription is the only writer of `photo`; the save thunk only toggles
 * `saving` and lets the next snapshot deliver the new picture.
 *
 * Two differences worth noticing:
 *   - the photo belongs to the USER, not the ledger being viewed, so it is
 *     subscribed with scope 'user' and does NOT reset on `ledgerSwitched`;
 *   - it is not in the offline cache: a missing photo simply shows the
 *     initial for a moment, which is not worth 30 KB of AsyncStorage.
 */
import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as profileService from './profileService';

interface ProfileState {
  /** base64 JPEG (no "data:" prefix), or null for "show the initial" */
  photo: string | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
  saving: boolean;
}

const initialState: ProfileState = { photo: null, status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

/** Pass base64 to set the photo, null to remove it. */
export const saveProfilePhoto = createAsyncThunk<void, string | null, ThunkConfig>(
  'profile/savePhoto',
  async (photo, { getState, rejectWithValue }) => {
    try {
      await profileService.saveProfilePhoto(requireUid(getState()), photo);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
    },
    liveReceived(state, action: PayloadAction<string | null>) {
      state.status = 'succeeded';
      state.photo = action.payload;
    },
    liveFailed(state, action: PayloadAction<string>) {
      state.status = 'failed';
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(saveProfilePhoto.pending, (state) => {
        state.saving = true;
      })
      .addCase(saveProfilePhoto.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(saveProfilePhoto.rejected, (state) => {
        state.saving = false;
      })
      // Forget the photo on sign-out, like every other per-user slice.
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectProfilePhoto: (state) => state.photo,
    selectProfileSaving: (state) => state.saving,
  },
});

export const profileLive = {
  started: profileSlice.actions.liveStarted,
  received: profileSlice.actions.liveReceived,
  failed: profileSlice.actions.liveFailed,
};
export const { selectProfilePhoto, selectProfileSaving } = profileSlice.selectors;

export default profileSlice.reducer;
