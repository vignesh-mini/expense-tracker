/**
 * Goal arithmetic, PURE: a goal, its contributions and today in; progress
 * and pace out. Tested in math.test.ts.
 */
import type { Transaction } from '@/features/expenses/types';
import { round2 } from '@/utils/money';
import type { Goal } from './types';

export interface GoalSummary {
  goal: Goal;
  saved: number;
  remaining: number;
  /** 0-100 */
  percent: number;
  /** months in which a contribution can still be made, THIS one included, or null without a date */
  monthsLeft: number | null;
  /** remaining / monthsLeft, or null without a date */
  neededPerMonth: number | null;
  done: boolean;
}

/**
 * Calendar months from `today`'s month through the target's month, INCLUDING
 * the current one: on 14 Dec with a target in Sep, that is Dec, Jan ... Sep = 10
 * chances to put money in, which is how people count instalments. A target
 * already behind us still counts as one month, so the pace never divides by zero.
 */
export function monthsToContribute(today: string, target: string): number {
  const [fy, fm] = today.split('-').map(Number);
  const [ty, tm] = target.split('-').map(Number);
  return Math.max((ty - fy) * 12 + (tm - fm), 0) + 1;
}

export function summarizeGoal(goal: Goal, contributions: Transaction[], today: string): GoalSummary {
  // Rounded to paise (audit M4): 0.02 + 64.07 + 35.91 is 99.99999999999999 in binary floats, which
  // would leave a reached goal at 99% with "₹0.00 to go" and never mark it done.
  const saved = round2(goal.startingAmount + contributions.reduce((sum, item) => sum + item.amount, 0));
  const remaining = round2(Math.max(goal.targetAmount - saved, 0));
  const done = goal.closed || remaining === 0;
  // Rounded DOWN (Fresh Light spec 10.1): 99.6% must not read as 100% before the goal is reached.
  const percent = goal.targetAmount > 0 ? Math.min(100, Math.floor((saved / goal.targetAmount) * 100)) : 0;
  const monthsLeft = goal.targetDate && !done ? monthsToContribute(today, goal.targetDate) : null;
  const neededPerMonth = monthsLeft !== null ? remaining / monthsLeft : null;
  return { goal, saved, remaining, percent, monthsLeft, neededPerMonth, done };
}
