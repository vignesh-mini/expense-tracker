/**
 * Balances are DERIVED, never stored (lesson 15). Each account starts at its
 * opening balance; every transaction that names it moves it. A cross-slice
 * selector joins the accounts slice with the transactions list, exactly like
 * budgets join caps with spending (lesson 10). The arithmetic itself lives in
 * balances.ts so it can be unit-tested without a store.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectAccounts } from './accountsSlice';
import { computeBalances } from './balances';
import { ACCOUNT_TYPE_META, type Account } from './types';

export type { AccountBalance } from './balances';

export const selectAccountBalances = createSelector([selectAccounts, selectAllTransactions], computeBalances);

/** Assets minus liabilities: a card's negative balance already subtracts itself. */
export const selectNetWorth = createSelector([selectAccountBalances], (rows) =>
  rows.reduce((sum, row) => sum + row.balance, 0),
);

export const selectAccountById = (state: RootState, id: string): Account | undefined =>
  selectAccounts(state).find((account) => account.id === id);

export type AccountNameMap = Record<string, string>;

export const selectAccountNameMap = createSelector([selectAccounts], (accounts): AccountNameMap => {
  const map: AccountNameMap = {};
  for (const account of accounts) map[account.id] = account.name;
  return map;
});

/** null = the transaction never named an account; a missing id = the account was deleted. */
export function getAccountName(map: AccountNameMap, id: string | null): string {
  if (!id) return 'No account';
  return map[id] ?? 'Unknown account';
}

export function isLiability(account: Account): boolean {
  return ACCOUNT_TYPE_META[account.type].liability;
}
