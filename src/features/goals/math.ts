/**
 * Goal arithmetic, PURE: a goal, its contributions and today in; progress
 * and pace out. Tested in math.test.ts.
 */
import type { Transaction } from '@/features/expenses/types';
import { addMonthsClamped } from '@/features/recurring/schedule';
import { round2, sumMoney } from '@/utils/money';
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
  /** lesson 44: a yearly sinking fund */
  repeating: boolean;
  /** the date being saved for: the target date, or a fund's due date THIS year */
  dueDate: string | null;
  /** contributions in today's month */
  thisMonth: number;
  /**
   * What this month should get to stay on pace, measured as if the month had
   * just begun: (remaining + thisMonth) / monthsLeft. Null without a date.
   */
  monthlyShare: number | null;
  /** monthlyShare − thisMonth, never below zero: what is still to put aside this month */
  stillThisMonth: number | null;
}

/**
 * A sinking fund's current cycle (lesson 44). The due date is the target date,
 * rolled forward a year at a time until it is today or later (the due day
 * itself still belongs to the cycle: that is pay day). `since` is the previous
 * due date: contributions ON or before it paid for last year's bill. In the
 * first cycle there is no previous one, so everything counts, the starting
 * amount too.
 */
export function fundCycle(targetDate: string, today: string): { dueDate: string; since: string | null } {
  const anchor = Number(targetDate.slice(8)); // keeps a 29 Feb fund on 29 Feb in leap years
  let dueDate = targetDate;
  while (dueDate < today) dueDate = addMonthsClamped(dueDate, 12, anchor);
  return { dueDate, since: dueDate === targetDate ? null : addMonthsClamped(dueDate, -12, anchor) };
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
  // Lesson 44: a sinking fund counts only this cycle's contributions, against this year's due date.
  const repeating = Boolean(goal.repeatYearly && goal.targetDate);
  const cycle = repeating && goal.targetDate ? fundCycle(goal.targetDate, today) : null;
  const counted = cycle?.since ? contributions.filter((item) => item.date > (cycle.since ?? '')) : contributions;
  const starting = cycle?.since ? 0 : goal.startingAmount;
  const dueDate = cycle?.dueDate ?? goal.targetDate;

  // Rounded to paise (audit M4): 0.02 + 64.07 + 35.91 is 99.99999999999999 in binary floats, which
  // would leave a reached goal at 99% with "₹0.00 to go" and never mark it done.
  const saved = round2(starting + counted.reduce((sum, item) => sum + item.amount, 0));
  const remaining = round2(Math.max(goal.targetAmount - saved, 0));
  // A full fund is READY, not done: next year it starts again. Only closing ends it.
  const done = goal.closed || (!repeating && remaining === 0);
  // Rounded DOWN (Fresh Light spec 10.1): 99.6% must not read as 100% before the goal is reached.
  const percent = goal.targetAmount > 0 ? Math.min(100, Math.floor((saved / goal.targetAmount) * 100)) : 0;
  const monthsLeft = dueDate && !done ? monthsToContribute(today, dueDate) : null;
  const neededPerMonth = monthsLeft !== null ? remaining / monthsLeft : null;
  const thisMonth = sumMoney(
    counted.filter((item) => item.date.startsWith(today.slice(0, 7))).map((item) => item.amount),
  );
  const monthlyShare = monthsLeft !== null ? round2((remaining + thisMonth) / monthsLeft) : null;
  const stillThisMonth = monthlyShare !== null ? Math.max(0, round2(monthlyShare - thisMonth)) : null;
  return {
    goal,
    saved,
    remaining,
    percent,
    monthsLeft,
    neededPerMonth,
    done,
    repeating,
    dueDate,
    thisMonth,
    monthlyShare,
    stillThisMonth,
  };
}

/**
 * Every open sinking fund together (lesson 44): what they need a month and
 * what is still to put aside this month. "Maasam ₹3,500 ethi vechaa podhum."
 */
export function fundsPlan(summaries: readonly GoalSummary[]): {
  funds: GoalSummary[];
  perMonth: number;
  stillThisMonth: number;
} {
  const funds = summaries.filter((summary) => summary.repeating && !summary.done);
  return {
    funds,
    perMonth: sumMoney(funds.map((fund) => fund.monthlyShare ?? 0)),
    stillThisMonth: sumMoney(funds.map((fund) => fund.stillThisMonth ?? 0)),
  };
}
