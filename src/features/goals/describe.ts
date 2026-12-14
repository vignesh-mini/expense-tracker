/** One line of pace for a goal, shared by the Goals screen and the Home card. */
import { formatCurrency, formatCurrencyShort, formatDate } from '@/utils/format';
import type { GoalSummary } from './math';

export function describePace(summary: GoalSummary): string {
  const { goal } = summary;
  if (summary.done) return goal.closed ? 'Closed' : 'Reached';
  if (summary.neededPerMonth === null || !goal.targetDate) return `${formatCurrencyShort(summary.remaining)} to go`;
  return `${formatCurrency(summary.neededPerMonth)}/month to reach it by ${formatDate(goal.targetDate)}`;
}
