import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { selectGoals } from './goalsSlice';
import { fundsPlan, summarizeGoal, type GoalSummary } from './math';
import type { Goal } from './types';

const selectTodayArg = (_state: RootState, today: string) => today;

/** Contributions grouped by goal id (newest first, since the list is sorted). */
export const selectContributionsByGoal = createSelector([selectAllTransactions], (items) => {
  const map = new Map<string, Transaction[]>();
  for (const item of items) {
    if (!item.goalId) continue;
    // Push into the existing bucket (audit L4): re-spreading the array per item made this quadratic.
    const bucket = map.get(item.goalId);
    if (bucket) bucket.push(item);
    else map.set(item.goalId, [item]);
  }
  return map;
});

export const selectGoalSummaries = createSelector(
  [selectGoals, selectContributionsByGoal, selectTodayArg],
  (goals, byGoal, today): GoalSummary[] => goals.map((goal) => summarizeGoal(goal, byGoal.get(goal.id) ?? [], today)),
);

/** Open goals, the ones pickers and Home care about. */
export const selectOpenGoalSummaries = createSelector([selectGoalSummaries], (summaries) =>
  summaries.filter((summary) => !summary.goal.closed),
);

export const selectGoalById = (state: RootState, id: string): Goal | undefined =>
  selectGoals(state).find((goal) => goal.id === id);

export type GoalNameMap = Record<string, string>;

export const selectGoalNameMap = createSelector([selectGoals], (goals): GoalNameMap => {
  const map: GoalNameMap = {};
  for (const goal of goals) map[goal.id] = goal.title;
  return map;
});

/** Lesson 44: every open sinking fund, and what they need this month together. */
export const selectFundsPlan = createSelector([selectGoalSummaries], fundsPlan);
