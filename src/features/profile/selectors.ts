import { createSelector } from '@reduxjs/toolkit';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectGoals } from '@/features/goals/goalsSlice';
import { summarizeProfile } from './stats';

/** Profile's snapshot numbers; recomputed only when one of the three lists changes. */
export const selectProfileStats = createSelector(
  [selectAllTransactions, selectAccounts, selectGoals],
  summarizeProfile,
);
