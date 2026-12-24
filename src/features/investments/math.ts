/**
 * Investment arithmetic (lesson 54), PURE: holdings and their tagged entries
 * in, what went in, what it is worth and the gain out. Tested in
 * __tests__/math.test.ts.
 *
 *   invested  = starting amount + tagged expenses (money put in)
 *   withdrawn = tagged income (redemptions, dividends: money taken out)
 *   gain      = value now + withdrawn − invested
 *
 * The gain counts what was taken out, so selling half a fund at a profit does
 * not look like a loss. It is an absolute gain, not an annual rate: an XIRR
 * needs every date and amount precisely, and a wrong-looking "23% a year" does
 * more harm than "₹12,400 up, 8.3%".
 */
import type { Transaction } from '@/features/expenses/types';
import { daysBetween } from '@/features/recurring/schedule';
import { ownAmount } from '@/features/splits/split';
import { round2, sumMoney } from '@/utils/money';
import type { Holding, HoldingType } from './types';

/** A value typed longer ago than this is shown as "update the value". */
export const STALE_AFTER_DAYS = 31;

export interface HoldingSummary {
  holding: Holding;
  invested: number;
  withdrawn: number;
  value: number;
  gain: number;
  /** gain / invested as a percentage with one decimal; null with nothing invested */
  gainPercent: number | null;
  /** days since the value was typed */
  valueAge: number;
  stale: boolean;
  entries: Transaction[];
}

function moneyIn(entries: readonly Transaction[]): number {
  return sumMoney(entries.filter((item) => item.kind === 'expense').map(ownAmount));
}

function moneyOut(entries: readonly Transaction[]): number {
  return sumMoney(entries.filter((item) => item.kind === 'income').map((item) => item.amount));
}

export function summarizeHolding(holding: Holding, entries: readonly Transaction[], today: string): HoldingSummary {
  const invested = round2(holding.startingInvested + moneyIn(entries));
  const withdrawn = moneyOut(entries);
  const value = holding.currentValue;
  const gain = round2(value + withdrawn - invested);
  const valueAge = Math.max(0, daysBetween(holding.valueDate, today));
  return {
    holding,
    invested,
    withdrawn,
    value,
    gain,
    gainPercent: invested > 0 ? Math.round((gain / invested) * 1000) / 10 : null,
    valueAge,
    stale: !holding.closed && valueAge > STALE_AFTER_DAYS,
    entries: [...entries].sort((a, b) => b.date.localeCompare(a.date)),
  };
}

export interface Portfolio {
  /** open holdings only */
  holdings: HoldingSummary[];
  invested: number;
  value: number;
  gain: number;
  gainPercent: number | null;
  /** share of the value by type, the biggest first */
  allocation: { type: HoldingType; value: number; percent: number }[];
  staleCount: number;
}

export function portfolio(summaries: readonly HoldingSummary[]): Portfolio {
  const open = summaries.filter((summary) => !summary.holding.closed);
  const invested = sumMoney(open.map((summary) => summary.invested));
  const value = sumMoney(open.map((summary) => summary.value));
  const gain = sumMoney(open.map((summary) => summary.gain));
  const byType = new Map<HoldingType, number>();
  for (const summary of open) byType.set(summary.holding.type, (byType.get(summary.holding.type) ?? 0) + summary.value);
  return {
    holdings: open,
    invested,
    value,
    gain,
    gainPercent: invested > 0 ? Math.round((gain / invested) * 1000) / 10 : null,
    allocation: [...byType.entries()]
      .map(([type, total]) => ({
        type,
        value: round2(total),
        percent: value > 0 ? Math.round((total / value) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value),
    staleCount: open.filter((summary) => summary.stale).length,
  };
}

/**
 * What the open holdings were worth at a past date, AT COST (lesson 45's
 * history): the starting amount plus money in, minus money out, up to that
 * date, never below zero. Past market values were never typed, so cost is the
 * honest stand-in; today's point uses the typed value instead.
 */
export function holdingsAtCost(
  holdings: readonly Holding[],
  entriesByHolding: ReadonlyMap<string, readonly Transaction[]>,
  date: string,
): number {
  let total = 0;
  for (const holding of holdings) {
    if (holding.closed || holding.createdAt.slice(0, 10) > date) continue;
    const upTo = (entriesByHolding.get(holding.id) ?? []).filter((item) => item.date <= date);
    total += Math.max(0, holding.startingInvested + moneyIn(upTo) - moneyOut(upTo));
  }
  return round2(total);
}
