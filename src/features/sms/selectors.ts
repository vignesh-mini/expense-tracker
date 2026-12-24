/**
 * What smsRows needs from the store, gathered once and memoized (lesson 40):
 * the accounts (for last digits), every transaction (learned categories,
 * duplicates), split balances (pay-backs) and custom category names.
 */
import { createSelector } from '@reduxjs/toolkit';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectCategoryOptions } from '@/features/categories/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectPersonBalances } from '@/features/splits/selectors';
import type { SmsRowsContext } from './smsRows';
import { selectSmsInbox } from './smsInboxSlice';

export const selectSmsContext = createSelector(
  [selectAccounts, selectAllTransactions, selectPersonBalances, selectCategoryOptions],
  (accounts, transactions, people, options): SmsRowsContext => ({
    accounts,
    transactions,
    people,
    customHints: options
      .filter((option) => option.custom)
      .map((option) => ({ id: option.id, label: option.meta.label })),
  }),
);

/** The phone's waiting SMS in the shape smsRows takes. */
export const selectSmsInboxMessages = createSelector([selectSmsInbox], (items) =>
  items.map(({ id, body, receivedAt }) => ({ id, body, receivedAt })),
);
