/**
 * Unusual spending (lesson 47) over living spending at your share. `today` is
 * an argument, like every date-dependent selector in the app.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllSpending } from '@/features/expenses/selectors';
import { findAnomalies } from './anomalies';

export const selectSpendingAnomalies = createSelector(
  [selectAllSpending, (_state: RootState, today: string) => today],
  findAnomalies,
);
