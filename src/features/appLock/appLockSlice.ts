/**
 * App lock state (lesson 36): is the lock switched on, and is the app locked
 * right now. Two booleans, both serializable.
 *
 * Device-local like the language: NOT reset on sign-out or ledger switch.
 *
 * Signing in with the password unlocks: the user just proved who they are, so
 * asking for a fingerprint on top would be asking twice. That is why the slice
 * listens to `signIn` / `signUp`, which only fire from the login form, and NOT
 * to `userChanged`, which also fires when Firebase restores a saved session at
 * launch (the case the lock is there for).
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AppDispatch } from '@/app/store';
import { signIn, signUp } from '@/features/auth/authSlice';
import { saveAppLock } from './appLockService';

interface AppLockState {
  enabled: boolean;
  locked: boolean;
}

const initialState: AppLockState = { enabled: false, locked: false };

const appLockSlice = createSlice({
  name: 'appLock',
  initialState,
  reducers: {
    /** At launch, from storage: a lock that is on starts LOCKED. */
    appLockLoaded(state, action: PayloadAction<boolean>) {
      state.enabled = action.payload;
      state.locked = action.payload;
    },
    /** The Settings switch. The user has just passed the phone's prompt, so it is unlocked either way. */
    appLockSet(state, action: PayloadAction<boolean>) {
      state.enabled = action.payload;
      state.locked = false;
    },
    appLocked(state) {
      if (state.enabled) state.locked = true;
    },
    appUnlocked(state) {
      state.locked = false;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(signIn.fulfilled, (state) => {
      state.locked = false;
    });
    builder.addCase(signUp.fulfilled, (state) => {
      state.locked = false;
    });
  },
  selectors: {
    selectAppLockEnabled: (state) => state.enabled,
    selectAppLocked: (state) => state.enabled && state.locked,
  },
});

export const { appLockLoaded, appLockSet, appLocked, appUnlocked } = appLockSlice.actions;
export const { selectAppLockEnabled, selectAppLocked } = appLockSlice.selectors;
export default appLockSlice.reducer;

/** The one way to flip the switch: the store, then the saved preference (like applyLanguage). */
export function setAppLock(dispatch: AppDispatch, enabled: boolean): void {
  dispatch(appLockSet(enabled));
  void saveAppLock(enabled);
}
