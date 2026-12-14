import { createAsyncThunk, createSlice, isFulfilled, isPending, isRejected } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { deleteAllAccounts } from '@/features/settings/dataTools';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as accountsService from './accountsService';
import type { Account, AccountInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface AccountsState {
  items: Account[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: AccountsState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const fetchAccounts = createAsyncThunk<Account[], void, ThunkConfig>(
  'accounts/fetch',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await accountsService.fetchAccounts(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const addAccount = createAsyncThunk<Account, AccountInput, ThunkConfig>(
  'accounts/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await accountsService.addAccount(requireUid(getState()), input);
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
    return await accountsService.updateAccount(requireUid(getState()), update);
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

export const deleteAccount = createAsyncThunk<string, string, ThunkConfig>(
  'accounts/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await accountsService.deleteAccount(requireUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/** The fourth slice built on the same template as expenses; compare them side by side. */
const accountsSlice = createSlice({
  name: 'accounts',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchAccounts.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load your accounts.';
      })
      .addCase(addAccount.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(updateAccount.fulfilled, (state, action) => {
        const existing = state.items.find((item) => item.id === action.payload.id);
        if (existing) Object.assign(existing, action.payload.changes);
      })
      .addCase(deleteAccount.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addCase(deleteAllAccounts.fulfilled, (state) => {
        state.items = [];
      })
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addAccount, updateAccount, deleteAccount), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addAccount, updateAccount, deleteAccount), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addAccount, updateAccount, deleteAccount), (state, action) => {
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

export const { selectAccounts, selectAccountsStatus, selectAccountsSaving, selectAccountsError } =
  accountsSlice.selectors;

export default accountsSlice.reducer;
