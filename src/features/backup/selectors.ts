import { createSelector } from '@reduxjs/toolkit';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectBudget } from '@/features/budgets/budgetSlice';
import { selectCustomCategories, selectHiddenCategories } from '@/features/categories/categoriesSlice';
import { selectExpenseItems } from '@/features/expenses/expensesSlice';
import { selectGoals } from '@/features/goals/goalsSlice';
import { selectHoldings } from '@/features/investments/investmentsSlice';
import { selectLoans } from '@/features/loans/loansSlice';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import type { BackupCollection, BackupData } from './backup';

/** Everything the account holds, in the shape the backup file uses: one cross-slice join. */
export const selectBackupData = createSelector(
  [
    selectExpenseItems,
    selectAccounts,
    selectRecurringRules,
    selectLoans,
    selectGoals,
    selectHoldings,
    selectCustomCategories,
    selectHiddenCategories,
    selectBudget,
  ],
  (transactions, accounts, recurring, loans, goals, holdings, categories, hiddenCategories, budget): BackupData => ({
    transactions,
    accounts,
    recurring,
    loans,
    goals,
    holdings,
    categories,
    hiddenCategories,
    budget,
  }),
);

/** The ids already in the account, for the restore preview (add vs replace). */
export const selectExistingIds = createSelector([selectBackupData], (data): { [K in BackupCollection]: string[] } => ({
  transactions: data.transactions.map((item) => item.id),
  accounts: data.accounts.map((item) => item.id),
  recurring: data.recurring.map((item) => item.id),
  loans: data.loans.map((item) => item.id),
  goals: data.goals.map((item) => item.id),
  holdings: data.holdings.map((item) => item.id),
  categories: data.categories.map((item) => item.id),
}));
