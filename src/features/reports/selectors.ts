import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAccountNameMap } from '@/features/accounts/selectors';
import { selectCategoryMetaMap } from '@/features/categories/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectGoalNameMap } from '@/features/goals/selectors';
import { selectLoans } from '@/features/loans/loansSlice';
import type { CsvNames } from './csv';
import { categoryTrends, monthKeysEnding, monthlyFlows } from './trends';

const selectMonthArg = (_state: RootState, month: string) => month;
const selectCountArg = (_state: RootState, _month: string, count: number) => count;

/** Usage: selectMonthlyFlows(state, '2026-12', 6): six months ending December, oldest first. */
export const selectMonthlyFlows = createSelector(
  [selectAllTransactions, selectMonthArg, selectCountArg],
  (items, month, count) => monthlyFlows(items, monthKeysEnding(month, count)),
);

export const selectCategoryTrends = createSelector([selectAllTransactions, selectMonthArg], (items, month) =>
  categoryTrends(items, month),
);

/** Everything the CSV needs to print names instead of ids: one cross-slice join. */
export const selectCsvNames = createSelector(
  [selectAccountNameMap, selectCategoryMetaMap, selectLoans, selectGoalNameMap],
  (accounts, metaMap, loans, goals): CsvNames => ({
    accounts,
    categories: Object.fromEntries(Object.entries(metaMap).map(([id, meta]) => [id, meta.label])),
    loans: Object.fromEntries(loans.map((loan) => [loan.id, loan.title])),
    goals,
  }),
);
