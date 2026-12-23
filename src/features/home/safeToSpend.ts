/**
 * "Safe to spend today" and the month-end forecast (lesson 37). Pure, tested
 * in __tests__/safeToSpend.test.ts; `selectSafeToSpend` feeds it from the store.
 *
 * The question a user actually asks on the 18th is not "what did I spend?"
 * (the Spent tile says that) but "how much can I still spend, today?". The
 * answer needs four things the app already has:
 *
 *   base       what this month may hold: the budget's living cap if one is set,
 *              else income (received + still expected from income rules)
 *              minus what is set aside (saved + still due to savings rules)
 *   spent      living spending so far (lesson 21: savings are not spending)
 *   bills      living bills from recurring rules still DUE this month and not
 *              yet entered: rent on the 28th is already spoken for
 *   days left  including today
 *
 *   per day     = (base − spent before today − bills) / days left, rounded DOWN
 *   left today  = per day − spent today
 *
 * Today's own spending is taken from today's share, not spread over the rest
 * of the month: buying lunch should move "left today", not tomorrow's number.
 *
 * The forecast projects the EVERYDAY pace: spending without a `recurringId`
 * (bills are already counted as bills) per day so far, carried to the last
 * day. With a few days of data one big purchase looks like a habit, so there
 * is no forecast before FORECAST_FROM_DAY.
 */
import type { RecurringRule } from '@/features/recurring/types';
import { dueDatesThrough, isEnteredForPeriod } from '@/features/recurring/schedule';
import { SET_ASIDE_CATEGORIES, type Transaction } from '@/features/expenses/types';
import { daysInMonth } from '@/utils/format';
import { round2, sumMoney } from '@/utils/money';

export const FORECAST_FROM_DAY = 7;

export type SafeBasis = 'budget' | 'income';

export interface SafeToSpend {
  /** what the base came from; the card says which */
  basis: SafeBasis;
  base: number;
  /** living spending so far this month, today included */
  spent: number;
  spentToday: number;
  /** living bills still due this month and not entered */
  bills: number;
  /** base − spent − bills: negative once the month is overspent */
  available: number;
  /** days left in the month, today included (at least 1) */
  daysLeft: number;
  /** today's share, whole rupees, never negative */
  perDay: number;
  /** perDay − spentToday: negative means today went over its share */
  leftToday: number;
  /** null before FORECAST_FROM_DAY */
  forecast: { projected: number; margin: number } | null;
}

export interface SafeToSpendInput {
  /** "YYYY-MM-DD" */
  today: string;
  /** the budget's month cap, or null */
  monthlyLimit: number | null;
  /** this month's LIVING spending (selectSpendingForMonth) */
  spending: Transaction[];
  /** income received this month */
  income: number;
  /** set aside this month (savings, investment) */
  setAside: number;
  rules: RecurringRule[];
  /** every transaction, to tell an entered due from an open one */
  transactions: Transaction[];
}

const isSetAside = (category: string) => SET_ASIDE_CATEGORIES.has(category);

/** The total of a group of rules' dues this month that have no entry yet. */
function openDues(rules: RecurringRule[], transactions: Transaction[], monthStart: string, monthEnd: string): number {
  return sumMoney(
    rules.flatMap((rule) =>
      dueDatesThrough(rule, monthEnd)
        .filter((date) => date >= monthStart && !isEnteredForPeriod(rule, transactions, date))
        .map(() => rule.amount),
    ),
  );
}

export function safeToSpend(input: SafeToSpendInput): SafeToSpend | null {
  const { today, monthlyLimit, spending, income, setAside, rules, transactions } = input;
  const month = today.slice(0, 7);
  const length = daysInMonth(month);
  const monthStart = `${month}-01`;
  const monthEnd = `${month}-${String(length).padStart(2, '0')}`;
  const day = Number(today.slice(8, 10));

  // Transfers move money between your own accounts; they are neither base nor bills.
  const active = rules.filter((rule) => !rule.paused);
  const livingRules = active.filter((rule) => rule.kind === 'expense' && !isSetAside(rule.category));
  const setAsideRules = active.filter((rule) => rule.kind === 'expense' && isSetAside(rule.category));
  const incomeRules = active.filter((rule) => rule.kind === 'income');

  const bills = openDues(livingRules, transactions, monthStart, monthEnd);

  let basis: SafeBasis;
  let base: number;
  if (monthlyLimit) {
    basis = 'budget';
    base = monthlyLimit;
  } else {
    const expectedIncome = income + openDues(incomeRules, transactions, monthStart, monthEnd);
    // No budget and no income at all: there is nothing to measure against, so no card.
    if (expectedIncome <= 0) return null;
    basis = 'income';
    base = round2(expectedIncome - setAside - openDues(setAsideRules, transactions, monthStart, monthEnd));
  }

  const spent = sumMoney(spending.map((item) => item.amount));
  const spentToday = sumMoney(spending.filter((item) => item.date === today).map((item) => item.amount));
  const daysLeft = Math.max(1, length - day + 1);
  const pool = base - (spent - spentToday) - bills;
  const perDay = pool > 0 ? Math.floor(pool / daysLeft) : 0;

  let forecast: SafeToSpend['forecast'] = null;
  if (day >= FORECAST_FROM_DAY) {
    const everyday = sumMoney(spending.filter((item) => !item.recurringId).map((item) => item.amount));
    // An estimate, so whole rupees: "₹28,173.91" would claim a precision the guess does not have.
    const projected = Math.round(spent + bills + (everyday / day) * (daysLeft - 1));
    forecast = { projected, margin: round2(base - projected) };
  }

  return {
    basis,
    base,
    spent,
    spentToday,
    bills,
    available: round2(base - spent - bills),
    daysLeft,
    perDay,
    leftToday: round2(perDay - spentToday),
    forecast,
  };
}
