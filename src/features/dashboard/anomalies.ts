/**
 * Unusual spending (lesson 47), PURE: living spending and today in, what looks
 * out of the ordinary out. Tested in __tests__/anomalies.test.ts.
 *
 * The month review (lesson 42) tells you on the 1st that food went up. This
 * tells you on the 18th, while there is still time to do something. Two
 * kinds, both measured against YOUR OWN past, never a fixed rule:
 *
 *   pace  a category's spending so far this month against what the last
 *         LOOKBACK_MONTHS spent BY THE SAME DAY of the month (on the 18th,
 *         their 1st–18th, not their whole month, or every month would look
 *         cheap early on)
 *   big   one recent entry far above what that category usually costs
 *         (the median of its last BIG_WINDOW_DAYS, so one old splurge does
 *         not move the bar)
 *
 * The input is selectAllSpending: living spending only (no savings, no
 * settle-ups) with split bills at your share (lesson 38).
 */
import type { ExpenseCategory, Transaction } from '@/features/expenses/types';
import { addDays } from '@/features/recurring/schedule';
import { daysInMonth, shiftMonth } from '@/utils/format';
import { round2 } from '@/utils/money';

export const LOOKBACK_MONTHS = 3;
/** "Unusual" pace: at least 40% above usual AND at least ₹500 more. */
export const PACE_RATIO = 1.4;
export const PACE_MIN_EXTRA = 500;
/** Before the 5th a single shop is "the whole month": too noisy to judge. */
export const PACE_FROM_DAY = 5;
/** A usual amount below this is too little to compare against. */
export const PACE_MIN_USUAL = 100;

export const BIG_RATIO = 3;
export const BIG_MIN_AMOUNT = 2000;
export const BIG_MIN_SAMPLES = 5;
export const BIG_WINDOW_DAYS = 90;
/** Only entries this recent are news. */
export const BIG_RECENT_DAYS = 7;

export type Anomaly =
  | {
      kind: 'pace';
      key: string;
      category: ExpenseCategory;
      /** spent so far this month */
      spent: number;
      /** the average of the last months up to the same day */
      usual: number;
      /** spent / usual, as a whole percentage above: 63 = "+63%" */
      percentAbove: number;
    }
  | {
      kind: 'big';
      key: string;
      transaction: Transaction;
      /** the median amount of that category before it */
      typical: number;
    };

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function findAnomalies(spending: readonly Transaction[], today: string): Anomaly[] {
  const out: Anomaly[] = [];
  const month = today.slice(0, 7);
  const day = Number(today.slice(8));
  const firstMonth = spending
    .reduce<string | null>((first, item) => (first === null || item.date < first ? item.date : first), null)
    ?.slice(0, 7);

  // ----- pace -----
  // Only months the user was already tracking count: a month before the first entry is not "₹0 usual".
  const past = Array.from({ length: LOOKBACK_MONTHS }, (_, i) => shiftMonth(month, -(i + 1))).filter(
    (key) => firstMonth !== undefined && key >= firstMonth,
  );
  if (day >= PACE_FROM_DAY && past.length > 0) {
    const now = new Map<string, number>();
    const before = new Map<string, number>();
    for (const item of spending) {
      if (item.date.startsWith(month) && item.date <= today) {
        now.set(item.category, (now.get(item.category) ?? 0) + item.amount);
        continue;
      }
      const key = item.date.slice(0, 7);
      // The same stretch of an earlier month: its 1st to the same day (the 31st clamps in short months).
      if (past.includes(key) && Number(item.date.slice(8)) <= Math.min(day, daysInMonth(key))) {
        before.set(item.category, (before.get(item.category) ?? 0) + item.amount);
      }
    }
    for (const [category, total] of now) {
      const spent = round2(total);
      const usual = round2((before.get(category) ?? 0) / past.length);
      if (usual < PACE_MIN_USUAL) continue; // new or rare: nothing to be unusual against
      if (spent >= usual * PACE_RATIO && spent - usual >= PACE_MIN_EXTRA) {
        out.push({
          kind: 'pace',
          key: `pace|${month}|${category}`,
          category,
          spent,
          usual,
          percentAbove: Math.round((spent / usual - 1) * 100),
        });
      }
    }
  }

  // ----- big -----
  const recentFrom = addDays(today, -(BIG_RECENT_DAYS - 1));
  for (const item of spending) {
    if (item.date < recentFrom || item.date > today || item.amount < BIG_MIN_AMOUNT) continue;
    const windowFrom = addDays(item.date, -BIG_WINDOW_DAYS);
    const samples = spending
      .filter(
        (other) =>
          other.id !== item.id &&
          other.category === item.category &&
          other.date >= windowFrom &&
          other.date < item.date,
      )
      .map((other) => other.amount);
    if (samples.length < BIG_MIN_SAMPLES) continue;
    const typical = round2(median(samples));
    if (item.amount >= typical * BIG_RATIO)
      out.push({ kind: 'big', key: `big|${item.id}`, transaction: item, typical });
  }

  // The biggest surprise first, in rupees: pace by the extra spent, a big entry by how far above usual.
  const weight = (a: Anomaly) => (a.kind === 'pace' ? a.spent - a.usual : a.transaction.amount - a.typical);
  return out.sort((a, b) => weight(b) - weight(a));
}
