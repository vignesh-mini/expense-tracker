/**
 * Data tools (lesson 20): wipe PARTS of the ledger on purpose. Starting over
 * is a real need (a wrong setup, a test run, a new financial year) and the
 * alternative, deleting rows one by one, is how people give up on an app.
 *
 * One thunk per kind of data, each a batch delete, each reflected in its own
 * slice. The screen composes them; nothing here knows about the UI.
 *
 * Audit H8: "delete all" is built from the slice's list, so each thunk first
 * checks that the list is the server's (`requireSynced`). Deleting "all" of a
 * cached list would leave behind whatever another device added since the
 * cache was written, and the screen would then report a wipe that was not.
 */
import { createAsyncThunk } from '@reduxjs/toolkit';
import { requireSynced } from '@/app/loadingSelectors';
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import * as accountsService from '@/features/accounts/accountsService';
import * as expensesService from '@/features/expenses/expensesService';
import type { TransactionKind } from '@/features/expenses/types';
import * as goalsService from '@/features/goals/goalsService';
import * as loansService from '@/features/loans/loansService';
import * as recurringService from '@/features/recurring/recurringService';
import { toErrorMessage } from '@/services/firebaseErrors';

type ThunkConfig = { state: RootState; rejectValue: string };

/** Deletes every transaction of the given kinds; expenses survive unless 'expense' is listed. */
export const deleteTransactionsOfKinds = createAsyncThunk<string[], TransactionKind[], ThunkConfig>(
  'dataTools/deleteTransactions',
  async (kinds, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      requireSynced(state.expenses.status, 'transactions');
      const ids = state.expenses.items.filter((item) => kinds.includes(item.kind)).map((item) => item.id);
      return await expensesService.deleteExpenses(requireLedgerUid(state), ids);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteAllAccounts = createAsyncThunk<string[], void, ThunkConfig>(
  'dataTools/deleteAccounts',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      requireSynced(state.accounts.status, 'accounts');
      return await accountsService.deleteAccounts(
        requireLedgerUid(state),
        state.accounts.items.map((item) => item.id),
      );
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteAllRecurring = createAsyncThunk<string[], void, ThunkConfig>(
  'dataTools/deleteRecurring',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      requireSynced(state.recurring.status, 'recurring rules');
      return await recurringService.deleteRules(
        requireLedgerUid(state),
        state.recurring.items.map((item) => item.id),
      );
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteAllLoans = createAsyncThunk<string[], void, ThunkConfig>(
  'dataTools/deleteLoans',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      requireSynced(state.loans.status, 'loans');
      return await loansService.deleteLoans(
        requireLedgerUid(state),
        state.loans.items.map((item) => item.id),
      );
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const deleteAllGoals = createAsyncThunk<string[], void, ThunkConfig>(
  'dataTools/deleteGoals',
  async (_, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      requireSynced(state.goals.status, 'goals');
      return await goalsService.deleteGoals(
        requireLedgerUid(state),
        state.goals.items.map((item) => item.id),
      );
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);
