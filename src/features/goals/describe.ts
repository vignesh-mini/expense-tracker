/** One line of pace for a goal, shared by the Goals screen and the Home card. */
import { formatCurrency, formatCurrencyShort, formatDate } from '@/utils/format';
import type { GoalSummary } from './math';
import { currentStrings } from '@/i18n/locale';

export function describePace(summary: GoalSummary): string {
  const { goal } = summary;
  // Lesson 35: worded in the current language, like the date helpers.
  const t = currentStrings().goals;
  if (summary.done) return goal.closed ? t.closed : t.reached;
  if (summary.neededPerMonth === null || !goal.targetDate) return t.toGo(formatCurrencyShort(summary.remaining));
  return t.perMonthBy(formatCurrency(summary.neededPerMonth), formatDate(goal.targetDate));
}
