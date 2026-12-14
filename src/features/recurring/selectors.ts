import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectRecurringRules } from './recurringSlice';
import { daysBetween, nextDueOnOrAfter } from './schedule';
import type { RecurringRule } from './types';

export interface UpcomingDue {
  rule: RecurringRule;
  dueDate: string;
  daysUntil: number;
}

const selectTodayArg = (_state: RootState, today: string) => today;
const selectDaysArg = (_state: RootState, _today: string, days: number) => days;

/**
 * Active rules due within `days` of `today`, soonest first. `today` is an
 * argument, not a call to the clock, so the selector stays pure and the
 * component decides what "today" means.
 */
export const selectUpcomingDues = createSelector(
  [selectRecurringRules, selectTodayArg, selectDaysArg],
  (rules, today, days): UpcomingDue[] =>
    rules
      .filter((rule) => !rule.paused)
      .flatMap((rule) => {
        const dueDate = nextDueOnOrAfter(rule, today);
        if (!dueDate) return [];
        const daysUntil = daysBetween(today, dueDate);
        return daysUntil <= days ? [{ rule, dueDate, daysUntil }] : [];
      })
      .sort((a, b) => a.daysUntil - b.daysUntil),
);

export const selectRecurringById = (state: RootState, id: string): RecurringRule | undefined =>
  selectRecurringRules(state).find((rule) => rule.id === id);
