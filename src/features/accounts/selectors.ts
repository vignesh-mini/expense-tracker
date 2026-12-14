/**
 * Balances are DERIVED, never stored (lesson 15). Each account starts at its
 * opening balance; every transaction that names it moves it. A cross-slice
 * selector joins the accounts slice with the transactions list, exactly like
 * budgets join caps with spending (lesson 10).
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectAccounts } from './accountsSlice';
import { ACCOUNT_TYPE_META, type Account } from './types';

export interface AccountBalance {
  account: Account;
  /** opening + inflow - outflow; negative on a credit card means money owed */
  balance: number;
  inflow: number;
  outflow: number;
}

export const selectAccountBalances = createSelector(
  [selectAccounts, selectAllTransactions],
  (accounts, transactions): AccountBalance[] => {
    const rows = new Map<string, AccountBalance>(
      accounts.map((account) => [account.id, { account, balance: account.openingBalance, inflow: 0, outflow: 0 }]),
    );
    const credit = (id: string | null, amount: number) => {
      const row = id ? rows.get(id) : undefined;
      if (row) {
        row.balance += amount;
        row.inflow += amount;
      }
    };
    const debit = (id: string | null, amount: number) => {
      const row = id ? rows.get(id) : undefined;
      if (row) {
        row.balance -= amount;
        row.outflow += amount;
      }
    };
    for (const item of transactions) {
      if (item.kind === 'income') credit(item.accountId, item.amount);
      else if (item.kind === 'expense') debit(item.accountId, item.amount);
      else {
        // a transfer leaves one account and enters another; it is neither income nor spending
        debit(item.accountId, item.amount);
        credit(item.toAccountId, item.amount);
      }
    }
    return [...rows.values()];
  },
);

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
