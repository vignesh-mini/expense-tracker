/**
 * The balance arithmetic, as a PURE function: accounts and transactions in,
 * balances out. The selector in selectors.ts only memoizes it. Keeping the
 * maths free of Redux and Firebase is what lets `balances.test.ts` run it
 * with three objects and no mocks (lesson 17).
 */
import type { Transaction } from '@/features/expenses/types';
import type { Account } from './types';

export interface AccountBalance {
  account: Account;
  /** opening + inflow - outflow; negative on a credit card means money owed */
  balance: number;
  inflow: number;
  outflow: number;
}

export function computeBalances(accounts: Account[], transactions: Transaction[]): AccountBalance[] {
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
}
