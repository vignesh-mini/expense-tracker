/**
 * The emergency fund meter (lesson 50), PURE: tested in __tests__/emergencyFund.test.ts.
 *
 * "If the salary stopped today, how long could I keep going?" Two numbers:
 *
 *   money you can reach    the balances of cash, bank and UPI accounts (never a
 *                          credit card: that is a debt), minus any account
 *                          marked "not emergency money" (an FD, a PPF account)
 *   a month of living      the average living spending of the last
 *                          LOOKBACK_MONTHS full months: no savings, no
 *                          settle-ups, split bills at your share, EMIs included
 *                          (they do not stop when the salary does)
 *
 *   months covered = money you can reach / a month of living
 *
 * Common advice is 3 to 6 months; the target is the user's choice.
 */
import type { Transaction } from '@/features/expenses/types';
import { shiftMonth } from '@/utils/format';
import { round2, sumMoney } from '@/utils/money';
import type { AccountBalance } from './balances';

export const LOOKBACK_MONTHS = 3;
export const EMERGENCY_TARGETS = [3, 6, 12] as const;
export type EmergencyTarget = (typeof EMERGENCY_TARGETS)[number];
export const DEFAULT_TARGET: EmergencyTarget = 6;

/** Whether an account's money counts: cards never, others unless switched off. */
export function countsAsEmergency(row: AccountBalance): boolean {
  return row.account.type !== 'card' && row.account.emergency !== false;
}

/**
 * The average living spending of the last full months that were tracked. The
 * running month is left out (half a month would make a month look cheap), and
 * so is any month before the first entry. Null without one full month.
 */
export function monthlyLiving(
  spending: readonly Transaction[],
  today: string,
): { average: number; months: number } | null {
  const first = spending.reduce<string | null>(
    (min, item) => (min === null || item.date < min ? item.date : min),
    null,
  );
  if (first === null) return null;
  const current = today.slice(0, 7);
  const months: string[] = [];
  for (
    let month = shiftMonth(current, -1);
    month >= first.slice(0, 7) && months.length < LOOKBACK_MONTHS;
    month = shiftMonth(month, -1)
  ) {
    months.push(month);
  }
  if (months.length === 0) return null;
  const total = sumMoney(spending.filter((item) => months.includes(item.date.slice(0, 7))).map((item) => item.amount));
  return { average: round2(total / months.length), months: months.length };
}

export type EmergencyStatus = 'low' | 'building' | 'ready';

export interface EmergencyFund {
  /** the accounts that count, with their balances */
  accounts: AccountBalance[];
  /** what they hold together, never below zero */
  liquid: number;
  /** a month of living, or null before one full month is tracked */
  monthly: number | null;
  /** how many full months were averaged */
  monthsAveraged: number;
  /** liquid / monthly, one decimal; null without a monthly figure */
  monthsCovered: number | null;
  target: EmergencyTarget;
  targetAmount: number | null;
  /** what is missing to reach the target, 0 when reached */
  shortBy: number | null;
  /** under a month, on the way, or at the target; null without a monthly figure */
  status: EmergencyStatus | null;
}

export function emergencyFund(
  balances: readonly AccountBalance[],
  spending: readonly Transaction[],
  today: string,
  target: EmergencyTarget = DEFAULT_TARGET,
): EmergencyFund {
  const accounts = balances.filter(countsAsEmergency);
  const liquid = Math.max(0, sumMoney(accounts.map((row) => row.balance)));
  const living = monthlyLiving(spending, today);
  const monthly = living && living.average > 0 ? living.average : null;
  // Rounded DOWN to one decimal: 5.97 months is not "6.0", the target is not yet met.
  const monthsCovered = monthly ? Math.floor((liquid / monthly) * 10) / 10 : null;
  const targetAmount = monthly ? round2(monthly * target) : null;
  return {
    accounts,
    liquid,
    monthly,
    monthsAveraged: living?.months ?? 0,
    monthsCovered,
    target,
    targetAmount,
    shortBy: targetAmount !== null ? round2(Math.max(0, targetAmount - liquid)) : null,
    status: monthsCovered === null ? null : monthsCovered < 1 ? 'low' : monthsCovered < target ? 'building' : 'ready',
  };
}
