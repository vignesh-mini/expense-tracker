/**
 * Balances are DERIVED, never stored (lesson 15). Each account starts at its
 * opening balance; every transaction that names it moves it. A cross-slice
 * selector joins the accounts slice with the transactions list, exactly like
 * budgets join caps with spending (lesson 10). The arithmetic itself lives in
 * balances.ts so it can be unit-tested without a store.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllSpending, selectAllTransactions } from '@/features/expenses/selectors';
import { selectAccounts } from './accountsSlice';
import { computeBalances } from './balances';
import { cardCycle, isBillDueSoon, type CardCycle } from './cardCycle';
import { emergencyFund } from './emergencyFund';
import { selectEmergencyTarget } from './emergencySlice';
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

/**
 * Lesson 41: the cycle, last bill and limit of every credit card (cardCycle.ts
 * does the maths). `today` is an argument like selectSafeToSpend's, so the
 * selector stays pure: `useAppSelector((state) => selectCardCycles(state, today))`.
 */
export const selectCardCycles = createSelector(
  [selectAccounts, selectAllTransactions, (_state: RootState, today: string) => today],
  (accounts, transactions, today): CardCycle[] =>
    accounts.filter((account) => account.type === 'card').map((account) => cardCycle(account, transactions, today)),
);

/** Bills to look at now (due within DUE_SOON_DAYS or overdue), the soonest first: Home and the reminders. */
export const selectCardBillsDueSoon = createSelector([selectCardCycles], (cycles) =>
  cycles.filter((card) => isBillDueSoon(card.bill)).sort((a, b) => (a.bill?.daysLeft ?? 0) - (b.bill?.daysLeft ?? 0)),
);

/** Every entry that touched one account on or after `from` (a card's cycle list), newest first. */
export const selectAccountEntriesSince = createSelector(
  [
    selectAllTransactions,
    (_state: RootState, accountId: string) => accountId,
    (_state: RootState, _accountId: string, from: string) => from,
  ],
  (transactions, accountId, from) =>
    transactions.filter(
      (item) => item.date >= from && (item.accountId === accountId || item.toAccountId === accountId),
    ),
);

/** Lesson 50: how many months of living the reachable money covers, against the chosen target. */
export const selectEmergencyFund = createSelector(
  [selectAccountBalances, selectAllSpending, selectEmergencyTarget, (_state: RootState, today: string) => today],
  (balances, spending, target, today) => emergencyFund(balances, spending, today, target),
);
