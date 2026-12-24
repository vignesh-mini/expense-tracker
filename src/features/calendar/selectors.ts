/**
 * The bill calendar joined from the selectors that already own each due date
 * (lesson 46). `month` and `today` are arguments, so the clock never enters:
 * `useAppSelector((state) => selectBillCalendar(state, '2026-12', today))`.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectCardCycles } from '@/features/accounts/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectGoalSummaries } from '@/features/goals/selectors';
import { selectLoanSummaries } from '@/features/loans/selectors';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import { selectRepeatSuggestions } from '@/features/recurring/selectors';
import { billCalendar } from './billCalendar';

const selectMonth = (_state: RootState, month: string) => month;
const selectToday = (_state: RootState, _month: string, today: string) => today;

export const selectBillCalendar = createSelector(
  [
    selectMonth,
    selectToday,
    selectRecurringRules,
    selectAllTransactions,
    (state: RootState, _month: string, today: string) => selectLoanSummaries(state, today),
    (state: RootState, _month: string, today: string) => selectCardCycles(state, today),
    (state: RootState, _month: string, today: string) => selectGoalSummaries(state, today),
    (state: RootState, _month: string, today: string) => selectRepeatSuggestions(state, today),
  ],
  (month, today, rules, transactions, loans, cards, goals, repeats) =>
    billCalendar({ month, today, rules, transactions, loans, cards, goals, repeats }),
);
