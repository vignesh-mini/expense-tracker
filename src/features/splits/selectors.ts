/**
 * Who owes what (lesson 38), derived from the transactions on every change and
 * never stored, like account balances. The arithmetic is the pure
 * `personBalances` in split.ts.
 *
 * It reads `selectAllTransactions` (full bills with their `split`), NOT
 * `selectAllExpenses`, whose split bills were already cut down to your share.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { sumMoney } from '@/utils/money';
import { personBalances, type PersonBalance } from './split';

export const selectPersonBalances = createSelector([selectAllTransactions], personBalances);

export const selectPersonByKey = (state: RootState, key: string): PersonBalance | undefined =>
  selectPersonBalances(state).find((person) => person.key === key);

/** What everyone still owes you together; people who overpaid do not cancel it out. */
export const selectTotalOwedToYou = createSelector([selectPersonBalances], (people) =>
  sumMoney(people.filter((person) => person.balance > 0).map((person) => person.balance)),
);

/** Names for the split editor's quick chips: everyone you have split with, most recent first. */
export const selectSplitPeopleNames = createSelector([selectPersonBalances], (people) =>
  [...people]
    .sort((a, b) => b.lastDate.localeCompare(a.lastDate) || a.name.localeCompare(b.name))
    .map((person) => person.name),
);
