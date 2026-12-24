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
export const selectHoldingsLoading = (state: RootState) => waiting(state.holdings.status);
export const selectBudgetLoading = (state: RootState) => waiting(state.budget.status);
export const selectCategoriesLoading = (state: RootState) => waiting(state.categories.status);
export const selectHouseholdLoading = (state: RootState) =>
  waiting(state.household.householdStatus) || waiting(state.household.membershipsStatus);

/** The ledger's two big slices: enough for a list, a backup or an export to mean anything. */
export const selectHomeLoading = (state: RootState) => selectExpensesLoading(state) || selectAccountsLoading(state);
/** Home also shows goals, dues and net worth, so it waits for those slices as well. */
export const selectHomeScreenLoading = (state: RootState) =>
  selectHomeLoading(state) || selectGoalsLoading(state) || selectLoansLoading(state) || selectRecurringLoading(state);

/**
 * Audit M1: a subscription that FAILS (rules denied, network gone for good)
 * used to look exactly like an empty ledger: zeros and "No transactions yet"
 * everywhere. This reports the first failed slice's message so one banner
 * (ConnectivityBanner) can say so; null means every subscription is healthy.
 */
export const selectAnyLiveError = (state: RootState): string | null => {
  const slices: { status: LoadStatus; error: string | null }[] = [
    state.expenses,
    state.accounts,
    state.recurring,
    state.loans,
    state.goals,
    state.holdings,
    state.budget,
    state.categories,
    { status: state.household.householdStatus, error: state.household.error },
    { status: state.household.membershipsStatus, error: state.household.error },
    state.profile,
  ];
  const failed = slices.find((slice) => slice.status === 'failed');
  if (!failed) return null;
  return failed.error ?? 'Something went wrong. Please try again.';
};

/**
 * Audit H8: a write BUILT FROM A LIST (delete everything in it, append to it,
 * de-duplicate against it) must only ever use the list the server confirmed.
 * `cached` is yesterday's copy from disk: deleting "all" of it leaves behind
 * what another device added since, and appending to it erases that. The guard
 * throws, and the thunk's try/catch turns the message into its rejection, the
 * same way `requireUid` does.
 */
export function requireSynced(status: LoadStatus, what: string): void {
  if (status !== 'succeeded') throw new Error(`Still syncing your ${what}, try again in a moment`);
}
