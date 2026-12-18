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
import * as expensesService from '@/features/expenses/expensesService';
import type { Transaction, TransactionInput } from '@/features/expenses/types';
import { notificationAdded } from '@/features/notifications/notificationsSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import { sendLocalNotification } from '@/services/notifications';
import { formatCurrency } from '@/utils/format';
import * as recurringService from './recurringService';
import { describeDue, generatedExpenseId, type ProcessPlan } from './schedule';
import type { RecurringInput, RecurringRule } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface RecurringState {
  items: RecurringRule[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
  /** true while a processing run (materialise + remind) is in flight */
  processing: boolean;
}

const initialState: RecurringState = { items: [], status: 'idle', error: null, saving: false, processing: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const addRecurring = createAsyncThunk<RecurringRule, RecurringInput, ThunkConfig>(
  'recurring/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      return await recurringService.addRule(requireLedgerUid(getState()), input);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export const updateRecurring = createAsyncThunk<
  recurringService.RuleUpdateResult,
  recurringService.RuleUpdate,
  ThunkConfig
>('recurring/update', async (update, { getState, rejectWithValue }) => {
  try {
    return await recurringService.updateRule(requireLedgerUid(getState()), update);
  } catch (error) {
    return rejectWithValue(toErrorMessage(error));
  }
});

export const deleteRecurring = createAsyncThunk<string, string, ThunkConfig>(
  'recurring/delete',
  async (id, { getState, rejectWithValue }) => {
    try {
      return await recurringService.deleteRule(requireLedgerUid(getState()), id);
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

export interface ProcessResult {
  /** transactions created from due rules; expensesSlice listens for these */
  added: Transaction[];
  ruleUpdates: recurringService.RuleUpdateResult[];
}

/**
 * The materialisation thunk. The PLAN is computed by pure code in the hook
 * (schedule.ts) and handed in; this thunk only executes it: one batch of
 * transactions, one batch of rule bookkeeping, then the reminders.
 *
 * Order matters: transactions first, bookkeeping second. If the app dies in
 * between, the next run sees the transactions already exist (planProcessing
 * checks recurringId + date) and simply advances the bookkeeping.
 */
export const processRecurring = createAsyncThunk<ProcessResult, ProcessPlan, ThunkConfig>(
  'recurring/process',
  async (plan, { getState, dispatch, rejectWithValue }) => {
    try {
      const uid = requireLedgerUid(getState());

      const adds: (TransactionInput & { id: string })[] = plan.creations.map(({ rule, dueDate }) => ({
        id: generatedExpenseId(rule.id, dueDate), // lesson 25: idempotent across devices
        kind: rule.kind,
        title: rule.title,
        amount: rule.amount,
        category: rule.category,
        date: dueDate,
        note: rule.note,
        accountId: rule.accountId,
        toAccountId: rule.toAccountId,
        recurringId: rule.id,
        loanId: rule.loanId,
        goalId: rule.goalId,
      }));
      const written = adds.length > 0 ? await expensesService.upsertExpenses(uid, { adds, updates: [] }) : null;

      // One update per rule, merging "generated through" and "reminded for".
      const changes = new Map<string, recurringService.RuleUpdate['changes']>();
      for (const { rule, dueDate } of plan.creations) {
        const current = changes.get(rule.id) ?? {};
        if (!current.lastGeneratedDate || dueDate > current.lastGeneratedDate) current.lastGeneratedDate = dueDate;
        changes.set(rule.id, current);
      }
      for (const { rule, dueDate } of plan.reminders) {
        changes.set(rule.id, { ...(changes.get(rule.id) ?? {}), lastReminderDate: dueDate });
      }
      const ruleUpdates = await recurringService.updateRules(
        uid,
        [...changes.entries()].map(([id, patch]) => ({ id, changes: patch })),
      );

      for (const { rule, dueDate, daysUntil } of plan.reminders) {
        const title = `${rule.title} ${describeDue(daysUntil)}`;
        const body =
          rule.mode === 'manual'
            ? `${formatCurrency(rule.amount)} · enter it from Home when you pay`
            : `${formatCurrency(rule.amount)} on ${dueDate}${rule.kind === 'income' ? ' (expected in)' : ''}`;
        dispatch(notificationAdded({ title, body, tone: 'info', icon: 'repeat-outline' }));
        // Audit H4: a due reminder posts on its own Android channel, not on the budget one.
        void sendLocalNotification(title, body, 'reminders');
      }

      return { added: written?.added ?? [], ruleUpdates };
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const recurringSlice = createSlice({
  name: 'recurring',
  initialState,
  reducers: {
    // Lesson 23: the rules list is written only by the live snapshot and the offline cache.
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<RecurringRule[]>) {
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
          state.items = action.payload.recurring;
          state.status = 'cached';
        }
      })
      .addCase(processRecurring.pending, (state) => {
        state.processing = true;
      })
      // Two-writers rule (lesson 23, audit M5): `items` is written by the live snapshot and the
      // disk cache only. The bookkeeping lands locally the moment the batch is committed (latency
      // compensation), before this even resolves; patching it here as well would keep a rejected
      // late write (lesson 29) on screen until the next snapshot. The processor's `attempted`
      // signature keeps the plan quiet in between.
      .addCase(processRecurring.fulfilled, (state) => {
        state.processing = false;
      })
      .addCase(processRecurring.rejected, (state, action) => {
        state.processing = false;
        state.error = action.payload ?? 'Could not process recurring rules.';
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState))
      .addMatcher(isPending(addRecurring, updateRecurring, deleteRecurring), (state) => {
        state.saving = true;
        state.error = null;
      })
      .addMatcher(isFulfilled(addRecurring, updateRecurring, deleteRecurring), (state) => {
        state.saving = false;
      })
      .addMatcher(isRejected(addRecurring, updateRecurring, deleteRecurring), (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not save the rule.';
      });
  },
  selectors: {
    selectRecurringRules: (state) => state.items,
    selectRecurringStatus: (state) => state.status,
    selectRecurringSaving: (state) => state.saving,
    selectRecurringProcessing: (state) => state.processing,
    selectRecurringError: (state) => state.error,
  },
});

export const {
  selectRecurringRules,
  selectRecurringStatus,
  selectRecurringSaving,
  selectRecurringProcessing,
  selectRecurringError,
} = recurringSlice.selectors;

export default recurringSlice.reducer;

export const recurringLive = {
  started: recurringSlice.actions.liveStarted,
  received: recurringSlice.actions.liveReceived,
  failed: recurringSlice.actions.liveFailed,
};
