/**
 * The subscription detector (lesson 43), PURE: transactions and rules in,
 * "this looks like it repeats" out. Tested in __tests__/repeats.test.ts.
 *
 * Netflix, the phone recharge, the gym: payments that come back every month
 * (or every year) for the same amount, typed by hand because nobody set up a
 * rule. Found, they become a rule in one tap, and from then on the app enters
 * them, reminds before they are due, and counts them in "bills still due"
 * (Safe to spend, lesson 37).
 *
 * What counts as a repeat:
 *   - the same name (personKey: trimmed, lower-case), plain expenses only
 *     (not rule-made, loan, goal, split or settle-up entries; not transfers)
 *   - the last REPEAT_MIN_COUNT payments each about a month apart (25–35 days)
 *     or about a year apart (350–380 days)
 *   - a steady amount: each of them within AMOUNT_TOLERANCE of the latest
 *   - still alive: the next one is not long overdue
 *   - no rule already covers it (same name), and the user did not say "not a repeat"
 *
 * Nothing is stored except that last "no" (device-local, see repeatsSlice.ts).
 */
import type { ExpenseCategory, Transaction } from '@/features/expenses/types';
import { personKey } from '@/features/splits/split';
import { round2 } from '@/utils/money';
import { addMonthsClamped, daysBetween } from './schedule';
import type { RecurringRule } from './types';

/** How many payments in a row make a pattern; a yearly one needs fewer, years are long. */
export const REPEAT_MIN_COUNT = 3;
export const REPEAT_MIN_COUNT_YEARLY = 2;
/** ±10%: a bill that moved from ₹199 to ₹209 is still the same subscription. */
export const AMOUNT_TOLERANCE = 0.1;

const GAPS = {
  monthly: { min: 25, max: 35, months: 1, count: REPEAT_MIN_COUNT },
  yearly: { min: 350, max: 380, months: 12, count: REPEAT_MIN_COUNT_YEARLY },
} as const;

export type RepeatFrequency = keyof typeof GAPS;

export interface RepeatSuggestion {
  /** stable id for "not a repeat": the name and the frequency */
  key: string;
  /** the latest spelling */
  title: string;
  /** the latest amount */
  amount: number;
  category: ExpenseCategory;
  accountId: string | null;
  frequency: RepeatFrequency;
  /** payments that fit the pattern, counted back from the latest */
  count: number;
  lastDate: string;
  /** the next expected payment AFTER today, where a rule made from it should start */
  nextDate: string;
  /** what it costs in a year */
  yearlyCost: number;
}

const isPlain = (item: Transaction) =>
  item.kind === 'expense' &&
  !item.recurringId &&
  !item.loanId &&
  !item.goalId &&
  !item.split?.length &&
  !item.settledWith;

/** How many of the newest payments fit one frequency's gaps and the latest amount. */
function runLength(items: readonly Transaction[], frequency: RepeatFrequency): number {
  const { min, max } = GAPS[frequency];
  const latest = items[0].amount;
  let count = 1;
  for (let i = 1; i < items.length; i++) {
    const gap = daysBetween(items[i].date, items[i - 1].date);
    const steady = Math.abs(items[i].amount - latest) <= latest * AMOUNT_TOLERANCE;
    if (gap < min || gap > max || !steady) break;
    count++;
  }
  return count;
}

export function findRepeats(
  transactions: readonly Transaction[],
  rules: readonly RecurringRule[],
  today: string,
  dismissed: readonly string[] = [],
): RepeatSuggestion[] {
  const covered = new Set(rules.map((rule) => personKey(rule.title)));
  const skip = new Set(dismissed);

  const byName = new Map<string, Transaction[]>();
  for (const item of transactions) {
    if (!isPlain(item) || item.date > today) continue;
    const name = personKey(item.title);
    if (!name || covered.has(name)) continue;
    byName.set(name, [...(byName.get(name) ?? []), item]);
  }

  const out: RepeatSuggestion[] = [];
  for (const [name, list] of byName) {
    // Newest first; two entries on one day (a double tap) count once.
    const items = [...list]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((item, index, all) => index === 0 || item.date !== all[index - 1].date);
    for (const frequency of ['monthly', 'yearly'] as const) {
      const key = `${name}|${frequency}`;
      const count = runLength(items, frequency);
      if (count < GAPS[frequency].count || skip.has(key)) continue;
      const last = items[0];
      const due = addMonthsClamped(last.date, GAPS[frequency].months);
      // Long overdue = cancelled. A payment a few days late is still alive.
      if (daysBetween(due, today) > GAPS[frequency].max - GAPS[frequency].min) continue;
      // Start the rule at the next payment AFTER today, so it never enters one already typed.
      let nextDate = due;
      while (nextDate <= today) nextDate = addMonthsClamped(nextDate, GAPS[frequency].months);
      out.push({
        key,
        title: last.title.trim(),
        amount: last.amount,
        category: last.category,
        accountId: last.accountId,
        frequency,
        count,
        lastDate: last.date,
        nextDate,
        yearlyCost: frequency === 'monthly' ? round2(last.amount * 12) : last.amount,
      });
      break; // monthly wins: a monthly payment is never also a yearly one
    }
  }
  // The dearest first: that is where cancelling saves the most.
  return out.sort((a, b) => b.yearlyCost - a.yearlyCost || a.title.localeCompare(b.title));
}
