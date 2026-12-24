/**
 * Tags and events (lesson 49), PURE: tested in __tests__/tags.test.ts.
 *
 * A category answers "what kind of spending?" (food, petrol). A TAG answers
 * "what for?" across categories: the Goa trip was food AND petrol AND a hotel
 * AND shopping. An entry can carry several tags ("Goa trip", "Office"), kept
 * in the OPTIONAL `Transaction.tags`, exactly as typed.
 *
 * Tags are matched by personKey (trim, collapse spaces, lower-case), like
 * split names: "Goa trip", "goa trip " and "GOA TRIP" are one tag, shown in
 * its latest spelling. Nothing about a tag is stored beyond the entries: its
 * list, totals and dates are derived, so renaming one entry's tag never
 * leaves a stale total behind.
 *
 * Money follows the split rules (lesson 38): `spentAmount` is your share of
 * an expense, `incomeAmount` skips settle-ups. Transfers move money between
 * your own accounts, so they count for neither.
 */
import type { ExpenseCategory, Transaction } from '@/features/expenses/types';
import { incomeAmount, personKey, spentAmount } from '@/features/splits/split';
import { daysBetween } from '@/features/recurring/schedule';
import { round2, sumMoney } from '@/utils/money';

/** A tag as typed, tidied: trimmed, inner spaces collapsed, at most 40 characters. */
export function cleanTag(text: string): string {
  return text.trim().replace(/\s+/g, ' ').slice(0, 40);
}

/** Adds a tag to a list unless the same tag (by key) is already there. */
export function addTag(tags: readonly string[], text: string): string[] {
  const tag = cleanTag(text);
  if (!tag || tags.some((existing) => personKey(existing) === personKey(tag))) return [...tags];
  return [...tags, tag];
}

export interface TagSummary {
  key: string;
  /** the latest spelling used */
  name: string;
  count: number;
  spent: number;
  income: number;
  /** first and last entry dates */
  from: string;
  to: string;
}

/** Every tag in use, the most recently used first. */
export function allTags(transactions: readonly Transaction[]): TagSummary[] {
  const map = new Map<string, TagSummary & { latest: string }>();
  for (const item of transactions) {
    for (const tag of item.tags ?? []) {
      const key = personKey(tag);
      if (!key) continue;
      const row = map.get(key);
      if (!row) {
        map.set(key, {
          key,
          name: tag,
          count: 1,
          spent: spentAmount(item),
          income: incomeAmount(item),
          from: item.date,
          to: item.date,
          latest: item.date,
        });
        continue;
      }
      row.count += 1;
      row.spent += spentAmount(item);
      row.income += incomeAmount(item);
      if (item.date < row.from) row.from = item.date;
      if (item.date > row.to) row.to = item.date;
      // The newest entry's spelling wins (ties: the later one in the list, which is older, does not).
      if (item.date > row.latest) {
        row.latest = item.date;
        row.name = tag;
      }
    }
  }
  return [...map.values()]
    .map(({ latest: _latest, ...row }) => ({ ...row, spent: round2(row.spent), income: round2(row.income) }))
    .sort((a, b) => b.to.localeCompare(a.to) || a.name.localeCompare(b.name));
}

export interface TagDetail extends TagSummary {
  /** days from the first entry to the last, both included */
  days: number;
  /** spending by category, the biggest first */
  byCategory: { category: ExpenseCategory; total: number; percent: number }[];
  /** the tagged entries, newest first */
  entries: Transaction[];
}

/** One tag in full, or null when no entry carries it any more. */
export function tagDetail(transactions: readonly Transaction[], key: string): TagDetail | null {
  const summary = allTags(transactions).find((row) => row.key === key);
  if (!summary) return null;
  const entries = transactions
    .filter((item) => (item.tags ?? []).some((tag) => personKey(tag) === key))
    .sort((a, b) => b.date.localeCompare(a.date));
  const totals = new Map<ExpenseCategory, number>();
  for (const item of entries) {
    const spent = spentAmount(item);
    if (spent > 0) totals.set(item.category, (totals.get(item.category) ?? 0) + spent);
  }
  const grand = sumMoney([...totals.values()]);
  const byCategory = [...totals.entries()]
    .map(([category, total]) => ({
      category,
      total: round2(total),
      percent: grand > 0 ? Math.round((total / grand) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
  return { ...summary, days: daysBetween(summary.from, summary.to) + 1, byCategory, entries };
}
