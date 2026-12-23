/**
 * The list screen's VIEW maths, pure (release audit L6). The selectors group a
 * month into sections (by day or by category) with each group's totals; the
 * screen then lets the user narrow the rows (kind, paying account, search).
 * The first version re-summed each group's totals inside the component after
 * filtering, with its own reduce and no rounding, so the one rule that matters
 * here ("a filtered group's total is the total of the rows you can SEE") had
 * no test. It lives here now, with `sumMoney` so paise stay paise (audit M4).
 */
import { incomeAmount, spentAmount } from '@/features/splits/split';
import { sumMoney } from '@/utils/money';
import type { Transaction } from './types';

/** What `filterSections` adds to every group it keeps. */
export interface SectionTotals {
  /** spent by the rows left (expenses only) */
  total: number;
  /** received by the rows left (income only); transfers count in neither */
  income: number;
  /** how many rows are left */
  count: number;
}

/**
 * Keeps, in every section, only the rows the predicate accepts, recomputes
 * that section's totals from the rows that remain and DROPS sections with
 * nothing left. A section's own fields (date, category, icon...) pass through
 * untouched, so the day grouping and the category grouping share this one
 * function: only `data` must be a list of transactions.
 *
 * The rows are not re-ordered: the selector already sorted them.
 */
export function filterSections<S extends { data: Transaction[] }>(
  sections: readonly S[],
  predicate: (item: Transaction) => boolean,
): (S & SectionTotals)[] {
  const kept: (S & SectionTotals)[] = [];
  for (const section of sections) {
    const data = section.data.filter(predicate);
    if (data.length === 0) continue;
    kept.push({
      ...section,
      data,
      // Your share of split bills, and no settle-ups as income (lesson 38).
      total: sumMoney(data.map(spentAmount)),
      income: sumMoney(data.map(incomeAmount)),
      count: data.length,
    });
  }
  return kept;
}
