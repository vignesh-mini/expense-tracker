import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
  type PayloadAction,
} from '@reduxjs/toolkit';
import { ledgerSwitched } from '@/app/ledgerActions';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as householdService from './householdService';
import { defaultHouseholdName } from './ledger';
import { EMPTY_HOUSEHOLD, type Household, type Membership } from './types';
import { currentStrings } from '@/i18n/locale';

type LoadStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface HouseholdState {
  /** the signed-in user's OWN household (they are the owner) */
  household: Household;
  householdStatus: LoadStatus;
  /** ledgers other people opened to this user */
  memberships: Membership[];
  membershipsStatus: LoadStatus;
  /** the ledger being shown: an owner's uid, or null for "my own" */
  activeLedgerUid: string | null;
  saving: boolean;
  error: string | null;
}

const initialState: HouseholdState = {
  household: EMPTY_HOUSEHOLD,
  householdStatus: 'idle',
  memberships: [],
  membershipsStatus: 'idle',
  activeLedgerUid: null,
  saving: false,
  error: null,
};

type ThunkConfig = { state: RootState; rejectValue: string };

/**
 * Invite by email. The thunk owns the checks that need state (is that me? is
 * it already a member?) and the lookup; the screen only validates the shape.
 * Household writes always use the user's OWN uid (requireUid), never the
 * ledger being viewed: you can only share what is yours.
 *
 * The write thunks resolve with nothing (audit M5): the household document is
 * live, so the snapshot after the write is the only writer of `household`.
 */
export const addMemberByEmail = createAsyncThunk<void, string, ThunkConfig>(
  'household/addMember',
  async (email, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const uid = requireUid(state);
      const owner = state.auth.user!;
      const member = await householdService.findProfileByEmail(email);
      if (!member) return rejectWithValue(currentStrings().household.errors.notVerified);
      if (member.uid === uid) return rejectWithValue(currentStrings().household.errors.ownAccount);
      if (state.household.household.members.includes(member.uid))
        return rejectWithValue(currentStrings().household.errors.already);
      await householdService.addMember({
        owner,
        household: state.household.household,
        defaultName: defaultHouseholdName(owner.displayName),
        member,
      });
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const removeMember = createAsyncThunk<void, string, ThunkConfig>(
  'household/removeMember',
  async (memberUid, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      await householdService.removeMember(requireUid(state), memberUid);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** Leave a ledger someone shared with me (lesson 29). The argument is the OWNER's uid. */
export const leaveHousehold = createAsyncThunk<void, string, ThunkConfig>(
  'household/leave',
  async (ownerUid, { getState, rejectWithValue }) => {
    try {
      await householdService.leaveHousehold(ownerUid, requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const renameHousehold = createAsyncThunk<void, string, ThunkConfig>(
  'household/rename',
  async (name, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      await householdService.renameHousehold(requireUid(state), state.household.household, name.trim());
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const householdSlice = createSlice({
  name: 'household',
  initialState,
  reducers: {
    householdStarted(state) {
      if (state.householdStatus === 'idle') state.householdStatus = 'loading';
    },
    householdReceived(state, action: PayloadAction<Household>) {
      state.householdStatus = 'succeeded';
      state.household = action.payload;
    },
    householdFailed(state, action: PayloadAction<string>) {
      state.householdStatus = 'failed';
      state.error = action.payload;
    },
    membershipsStarted(state) {
      if (state.membershipsStatus === 'idle') state.membershipsStatus = 'loading';
    },
    membershipsReceived(state, action: PayloadAction<Membership[]>) {
      state.membershipsStatus = 'succeeded';
      state.memberships = action.payload;
    },
    membershipsFailed(state, action: PayloadAction<string>) {
      state.membershipsStatus = 'failed';
      state.error = action.payload;
    },
    clearHouseholdError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(ledgerSwitched, (state, action) => {
        state.activeLedgerUid = action.payload;
      })
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addMemberByEmail, removeMember, renameHousehold), (state) => {
        state.saving = true;
        state.error = null;
      })
      // Two-writers rule (lesson 23, audit M5): `household` is written by the live snapshot only. The
      // local write shows up through it at once (latency compensation), and if the server later
      // rejects the write, the snapshot rolls it back, which a copy from the payload would not.
      .addMatcher(isFulfilled(addMemberByEmail, removeMember, renameHousehold), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addMemberByEmail, removeMember, renameHousehold), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? currentStrings().household.errors.update;
      });
  },
  selectors: {
    selectHousehold: (state) => state.household,
    selectMemberships: (state) => state.memberships,
    selectMembershipsStatus: (state) => state.membershipsStatus,
    selectActiveLedgerUid: (state) => state.activeLedgerUid,
    selectHouseholdSaving: (state) => state.saving,
    selectHouseholdError: (state) => state.error,
  },
});

export const { clearHouseholdError } = householdSlice.actions;
export const householdLive = {
  started: householdSlice.actions.householdStarted,
  received: householdSlice.actions.householdReceived,
  failed: householdSlice.actions.householdFailed,
};
export const membershipsLive = {
  started: householdSlice.actions.membershipsStarted,
  received: householdSlice.actions.membershipsReceived,
  failed: householdSlice.actions.membershipsFailed,
};
export const {
  selectHousehold,
  selectMemberships,
  selectMembershipsStatus,
  selectActiveLedgerUid,
  selectHouseholdSaving,
  selectHouseholdError,
} = householdSlice.selectors;

export default householdSlice.reducer;
