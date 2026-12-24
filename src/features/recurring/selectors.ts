import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectRecurringRules, selectRecurringStatus } from './recurringSlice';
import { findRepeats } from './repeats';
import { selectDismissedRepeats, selectDismissedRepeatsUid } from './repeatsSlice';
import { currentDue, daysBetween, isEnteredForPeriod, nextDueOnOrAfter } from './schedule';
import type { RecurringRule } from './types';

export interface UpcomingDue {
  rule: RecurringRule;
  dueDate: string;
  /** negative for a remind-only rule whose due day has passed this period */
  daysUntil: number;
  /** remind-only rule (lesson 21): the user enters the transaction by hand */
  manual: boolean;
  /** manual rules only: this period's entry already exists */
  entered: boolean;
}

const selectTodayArg = (_state: RootState, today: string) => today;
const selectDaysArg = (_state: RootState, _today: string, days: number) => days;

/**
 * Active rules due within `days` of `today`, soonest first. `today` is an
 * argument, not a call to the clock, so the selector stays pure and the
 * component decides what "today" means.
 *
 * An automatic rule is about its NEXT due date. A remind-only rule is about
 * THIS PERIOD's, which may already be past and still unpaid, so Home can keep
 * showing "not entered yet" with an Add button until the entry exists.
 */
export const selectUpcomingDues = createSelector(
  [selectRecurringRules, selectAllTransactions, selectTodayArg, selectDaysArg],
  (rules, transactions, today, days): UpcomingDue[] =>
    rules
      .filter((rule) => !rule.paused)
      .flatMap((rule) => {
        const manual = rule.mode === 'manual';
        const dueDate = manual ? currentDue(rule, today) : nextDueOnOrAfter(rule, today);
        if (!dueDate) return [];
        const daysUntil = daysBetween(today, dueDate);
        if (daysUntil > days) return [];
        const entered = manual && isEnteredForPeriod(rule, transactions, dueDate);
        return [{ rule, dueDate, daysUntil, manual, entered }];
      })
      .sort((a, b) => a.daysUntil - b.daysUntil),
);

export const selectRecurringById = (state: RootState, id: string): RecurringRule | undefined =>
  selectRecurringRules(state).find((rule) => rule.id === id);

/**
 * Lesson 43: payments that look like they repeat, for "Make it a rule". Empty
 * until the rules and the "Not a repeat" list have loaded, or a payment a rule
 * already covers would flash up as a suggestion on every start.
 */
export const selectRepeatSuggestions = createSelector(
  [
    selectAllTransactions,
    selectRecurringRules,
    selectRecurringStatus,
    selectDismissedRepeats,
    selectDismissedRepeatsUid,
    selectTodayArg,
  ],
  (transactions, rules, status, dismissed, dismissedUid, today) =>
    (status === 'succeeded' || status === 'cached') && dismissedUid !== null
      ? findRepeats(transactions, rules, today, dismissed)
      : [],
);
