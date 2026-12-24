/** Lesson 52: the fuel log over the transaction list, memoized. */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { fuelByMonth, fuelVehicles, vehicleNames } from './fuel';

export const selectFuelVehicles = createSelector([selectAllTransactions], fuelVehicles);

export const selectFuelByMonth = createSelector(
  [selectAllTransactions, (_state: RootState, today: string) => today],
  fuelByMonth,
);

export const selectVehicleNames = createSelector([selectAllTransactions], vehicleNames);
