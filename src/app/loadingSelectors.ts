/**
 * "Is this screen still waiting for its FIRST data?" (lesson 26). A slice is
 * waiting while its status is idle or loading; `cached` and `succeeded` both
 * have something to show, and `failed` shows its error. Screens use these to
 * decide between a skeleton and the real layout, so the rule lives in one
 * place instead of being retyped per screen.
 */
import type { RootState } from './store';

type LoadStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

const waiting = (status: LoadStatus) => status === 'idle' || status === 'loading';

export const selectExpensesLoading = (state: RootState) => waiting(state.expenses.status);
export const selectAccountsLoading = (state: RootState) => waiting(state.accounts.status);
export const selectRecurringLoading = (state: RootState) => waiting(state.recurring.status);
export const selectLoansLoading = (state: RootState) => waiting(state.loans.status);
export const selectGoalsLoading = (state: RootState) => waiting(state.goals.status);
export const selectBudgetLoading = (state: RootState) => waiting(state.budget.status);
export const selectHouseholdLoading = (state: RootState) =>
  waiting(state.household.householdStatus) || waiting(state.household.membershipsStatus);

/** The ledger's two big slices: enough for a list, a backup or an export to mean anything. */
export const selectHomeLoading = (state: RootState) => selectExpensesLoading(state) || selectAccountsLoading(state);
/** Home also shows goals, dues and net worth, so it waits for those slices as well. */
export const selectHomeScreenLoading = (state: RootState) =>
  selectHomeLoading(state) || selectGoalsLoading(state) || selectLoansLoading(state) || selectRecurringLoading(state);
