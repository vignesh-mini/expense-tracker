/**
 * Goal arithmetic, PURE: a goal, its contributions and today in; progress
 * and pace out. Tested in math.test.ts.
 */
import type { Transaction } from '@/features/expenses/types';
import type { Goal } from './types';

export interface GoalSummary {
  goal: Goal;
  saved: number;
  remaining: number;
  /** 0-100 */
  percent: number;
  /** whole months until the target date (0 = this month), or null without a date */
  monthsLeft: number | null;
  /** remaining / months left (at least one month), or null without a date */
  neededPerMonth: number | null;
  done: boolean;
}

/** Calendar months from `from` to `to`, counting a partial month as 0; never negative. */
export function monthsBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  return Math.max(months, 0);
}

export function summarizeGoal(goal: Goal, contributions: Transaction[], today: string): GoalSummary {
  const saved = goal.startingAmount + contributions.reduce((sum, item) => sum + item.amount, 0);
  const remaining = Math.max(goal.targetAmount - saved, 0);
  const done = goal.closed || remaining === 0;
  const percent = goal.targetAmount > 0 ? Math.min(100, Math.round((saved / goal.targetAmount) * 100)) : 0;
  const monthsLeft = goal.targetDate && !done ? monthsBetween(today, goal.targetDate) : null;
  const neededPerMonth = monthsLeft !== null ? remaining / Math.max(monthsLeft, 1) : null;
  return { goal, saved, remaining, percent, monthsLeft, neededPerMonth, done };
}
