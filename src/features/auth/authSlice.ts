/**
 * The auth SLICE: state + reducers + async thunks for one feature.
 *
 * Redux Toolkit's createSlice generates action creators and action types from
 * the reducer functions you write, and uses Immer under the hood so you can
 * "mutate" state (state.user = ...) while it produces an immutable copy.
 */
import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
  type PayloadAction,
} from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { deleteAccountEverywhere } from '@/features/profile/accountDeletion';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as authService from './authService';
import type { AuthStatus, AuthUser, Credentials, SignUpInput } from './types';
import { currentStrings } from '@/i18n/locale';

interface AuthState {
  user: AuthUser | null;
  status: AuthStatus;
  /** true while a sign-in / sign-up / sign-out request is in flight */
  loading: boolean;
  /** true while the account is being erased (lesson 31); its own flag so nothing else greys out */
  deleting: boolean;
  /** human-readable message for the last failed request */
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  status: 'checking',
  loading: false,
  deleting: false,
  error: null,
};

/**
 * createAsyncThunk<Returned, ThunkArg, ThunkApiConfig>
 *   Returned    -> what the promise resolves with (becomes action.payload on fulfilled)
 *   ThunkArg    -> what you pass when dispatching: dispatch(signIn({ email, password }))
 *   rejectValue -> the type of action.payload on rejected (we always use a string)
 *
 * Each thunk automatically dispatches three actions over its lifetime:
 *   auth/signIn/pending  -> auth/signIn/fulfilled  OR  auth/signIn/rejected
 */
type ThunkConfig = { rejectValue: string };

export const signUp = createAsyncThunk<AuthUser, SignUpInput, ThunkConfig>(
  'auth/signUp',
  async (input, { rejectWithValue }) => {
    try {
      return await authService.signUp(input);
    } catch (error) {
      // rejectWithValue puts OUR message in action.payload instead of a raw Error.
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const signIn = createAsyncThunk<AuthUser, Credentials, ThunkConfig>(
  'auth/signIn',
  async (credentials, { rejectWithValue }) => {
    try {
      return await authService.signIn(credentials);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * Password reset (lesson 06). No reducer cases: the screen awaits `.unwrap()`
 * and shows an alert, so nothing about it needs to live in state.
 */
export const requestPasswordReset = createAsyncThunk<string, string, ThunkConfig>(
  'auth/requestPasswordReset',
  async (email, { rejectWithValue }) => {
    try {
      await authService.sendPasswordReset(email);
      return email;
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * Rename (Profile screen). Like the password reset, it is not in the shared
 * `loading` matchers: the screen awaits `.unwrap()` and shows its own spinner,
 * so a rename never greys out the Sign in button somewhere else.
 */
export const updateDisplayName = createAsyncThunk<AuthUser, string, ThunkConfig>(
  'auth/updateDisplayName',
  async (name, { rejectWithValue }) => {
    try {
      return await authService.updateDisplayName(name);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** Lesson 30: Profile's "Send link" for an unverified email. */
export const resendVerification = createAsyncThunk<void, void, ThunkConfig>(
  'auth/resendVerification',
  async (_, { rejectWithValue }) => {
    try {
      await authService.sendVerificationEmail();
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** Lesson 30: Profile's "I've verified": re-reads the account and the slice stores the fresh user. */
export const refreshVerification = createAsyncThunk<AuthUser, void, ThunkConfig>(
  'auth/refreshVerification',
  async (_, { rejectWithValue }) => {
    try {
      return await authService.refreshUser();
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const signOutUser = createAsyncThunk<void, void, ThunkConfig>('auth/signOut', async (_, { rejectWithValue }) => {
  try {
    await authService.signOutUser();
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

/**
 * Delete the account (lesson 31, Play's User Data policy). The service has to
 * know whose ledgers to leave and whom to remove, which only the household
 * slice knows, and a thunk is the one place that can read other slices
 * (`state: RootState` in the config types `getState()`). The argument is the
 * password typed on the Delete account screen, so Firebase can re-authenticate
 * before anything is erased. On success the auth listener sees the session end
 * and lands on Login; no reducer here sets the user to null.
 */
export const deleteAccount = createAsyncThunk<void, string, ThunkConfig & { state: RootState }>(
  'auth/deleteAccount',
  async (password, { getState, rejectWithValue }) => {
    try {
      const { auth, household } = getState();
      if (!auth.user) throw new Error(currentStrings().errors.mustSignIn);
      await deleteAccountEverywhere({
        user: auth.user,
        password,
        memberships: household.memberships,
        householdMembers: household.household.members,
      });
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  // "reducers" = synchronous updates. Each one becomes an action creator with
  // the same name: dispatch(userChanged(user)).
  reducers: {
    /** Dispatched by the Firebase listener whenever the session changes. */
    userChanged(state, action: PayloadAction<AuthUser | null>) {
      state.user = action.payload;
      state.status = action.payload ? 'signedIn' : 'signedOut';
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  // "extraReducers" = respond to actions defined ELSEWHERE, e.g. thunk lifecycles.
  extraReducers: (builder) => {
    builder
      .addCase(signUp.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'signedIn';
      })
      .addCase(signIn.fulfilled, (state, action) => {
        state.user = action.payload;
        state.status = 'signedIn';
      })
      .addCase(updateDisplayName.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(refreshVerification.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(signOutUser.fulfilled, (state) => {
        state.user = null;
        state.status = 'signedOut';
      })
      // Lesson 31: its own flag, outside the shared matchers below, so the Delete account
      // screen alone shows the busy state. The screen reports errors itself via `.unwrap()`.
      .addCase(deleteAccount.pending, (state) => {
        state.deleting = true;
      })
      .addCase(deleteAccount.fulfilled, (state) => {
        state.deleting = false;
      })
      .addCase(deleteAccount.rejected, (state) => {
        state.deleting = false;
      })
      // Matchers run for ANY action they match. Three matchers replace nine
      // near-identical addCase() blocks for pending / fulfilled / rejected.
      // (addCase calls must come before addMatcher calls; RTK enforces this.)
      .addMatcher(isPending(signUp, signIn, signOutUser), (state) => {
        state.loading = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(signUp, signIn, signOutUser), (state) => {
        state.loading = false;
      })
      .addMatcher(isRejected(signUp, signIn, signOutUser), (state, action) => {
        state.loading = false;
        state.error = action.payload ?? action.error.message ?? currentStrings().errors.generic;
      });
  },
  // RTK 2.0: selectors co-located with the slice. They receive the ROOT state
  // and automatically reach into state.auth for you.
  selectors: {
    selectAuthUser: (state) => state.user,
    selectAuthStatus: (state) => state.status,
    selectAuthLoading: (state) => state.loading,
    selectAuthDeleting: (state) => state.deleting,
    selectAuthError: (state) => state.error,
  },
});

export const { userChanged, clearAuthError } = authSlice.actions;
export const { selectAuthUser, selectAuthStatus, selectAuthLoading, selectAuthDeleting, selectAuthError } =
  authSlice.selectors;

// The reducer is the default export so store.ts can register it under "auth".
export default authSlice.reducer;
