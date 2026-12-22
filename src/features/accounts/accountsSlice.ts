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
import { requireSynced } from '@/app/loadingSelectors';
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as accountsService from './accountsService';
import { computeBalances, openingForBalance } from './balances';
import type { Account, AccountInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface AccountsState {
  items: Account[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: AccountsState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const addAccount = createAsyncThunk<Account, AccountInput, ThunkConfig>(
  'accounts/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await accountsService.addAccount(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateAccount = createAsyncThunk<
  accountsService.AccountUpdateResult,
  accountsService.AccountUpdate,
  ThunkConfig
>('accounts/update', async (update, { getState, rejectWithValue }) => {
  try {
    return await accountsService.updateAccount(requireLedgerUid(getState()), update);
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

/**
 * "My bank app says ₹25,000 today": turns each typed balance into the opening
 * balance that produces it (balances.ts, pure) and writes them in one batch.
 * The maths reads every transaction, so both lists must be the server's, not
 * the disk cache (audit H8: requireSynced). Returns how many accounts changed.
 */
export const setCurrentBalances = createAsyncThunk<number, { id: string; balance: number }[], ThunkConfig>(
  'accounts/setCurrentBalances',
  async (targets, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const uid = requireLedgerUid(state);
      requireSynced(state.accounts.status, 'accounts');
      requireSynced(state.expenses.status, 'transactions');
      const rows = computeBalances(state.accounts.items, state.expenses.items);
      const updates = targets.flatMap((target) => {
        const row = rows.find((candidate) => candidate.account.id === target.id);
        return row ? [{ id: target.id, openingBalance: openingForBalance(row, target.balance) }] : [];
      });
      await accountsService.setOpeningBalances(uid, updates);
      return updates.length;
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteAccount = createAsyncThunk<string, string, ThunkConfig>(
  'accounts/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await accountsService.deleteAccount(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * The fourth slice built on the same template as expenses; compare them side
 * by side. Since lesson 23 the list is written only by the live snapshot
 * (liveReceived) and the offline cache (cacheRestored); write thunks just
 * drive the `saving` flag.
 */
const accountsSlice = createSlice({
  name: 'accounts',
  initialState,
  reducers: {
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<Account[]>) {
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
          state.items = action.payload.accounts;
          state.status = 'cached';
        }
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addAccount, updateAccount, setCurrentBalances, deleteAccount), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addAccount, updateAccount, setCurrentBalances, deleteAccount), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addAccount, updateAccount, setCurrentBalances, deleteAccount), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save the account.';
      });
  },
  selectors: {
    selectAccounts: (state) => state.items,
    selectAccountsStatus: (state) => state.status,
    selectAccountsSaving: (state) => state.saving,
    selectAccountsError: (state) => state.error,
  },
});

export const accountsLive = {
  started: accountsSlice.actions.liveStarted,
  received: accountsSlice.actions.liveReceived,
  failed: accountsSlice.actions.liveFailed,
};
export const { selectAccounts, selectAccountsStatus, selectAccountsSaving, selectAccountsError } =
  accountsSlice.selectors;

export default accountsSlice.reducer;
