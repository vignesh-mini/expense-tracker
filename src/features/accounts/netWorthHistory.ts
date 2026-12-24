/**
 * Net worth over time (lesson 45), PURE: accounts, transactions, loans and
 * today in, one point per month out. Tested in __tests__/netWorthHistory.test.ts.
 *
 * Nothing is snapshotted. A balance is opening + every movement up to a date
 * (lesson 15), so the balance at the end of ANY month can be worked out again
 * from the same entries; a loan's remaining amount at a date comes from the
 * same `accrue` walk as today's (lesson 29). Fix an old entry and the whole
 * history corrects itself, which a stored monthly snapshot never would.
 *
 *   net worth at D = Σ account balances at D − owed on loans at D + lent at D
 *
 * The last point (this month, as of today) therefore equals Home's net worth
 * (selectTotalNetWorth): same accounts, same open loans, same date.
 */
import type { Transaction } from '@/features/expenses/types';
import { accrue } from '@/features/loans/math';
import { holdingsAtCost } from '@/features/investments/math';
import type { Holding } from '@/features/investments/types';
import type { Loan } from '@/features/loans/types';
import { datesOfMonth, shiftMonth } from '@/utils/format';
import { round2, sumMoney } from '@/utils/money';
import { computeBalances } from './balances';
import type { Account } from './types';

export interface NetWorthPoint {
  month: string;
  /** the month's last day, or today for the running month */
  date: string;
  accounts: number;
  owed: number;
  lent: number;
  /** lesson 54: open investments, at cost for past months and at the typed value today */
  investments: number;
  netWorth: number;
  /** netWorth − the previous point's; null for the first point */
  change: number | null;
}

export interface NetWorthHistoryInput {
  accounts: readonly Account[];
  transactions: readonly Transaction[];
  loans: readonly Loan[];
  paymentsByLoan: ReadonlyMap<string, readonly Transaction[]>;
  today: string;
  /** how many months to show at most; null = since the first entry */
  months: number | null;
  /** lesson 54: OPTIONAL; without it there are no investments in the history */
  holdings?: {
    items: readonly Holding[];
    entriesByHolding: ReadonlyMap<string, readonly Transaction[]>;
    /** the portfolio's typed value now, for the last point (so it equals Home's net worth) */
    todayValue: number;
  };
}

/**
 * The month tracking began: the first entry or loan start. Earlier months
 * would only repeat the opening balances, which describe the start of
 * tracking, not those months.
 */
function firstMonth(input: NetWorthHistoryInput): string | null {
  let first: string | null = null;
  const consider = (date: string) => {
    if (date && (first === null || date < first)) first = date;
  };
  for (const item of input.transactions) consider(item.date);
  for (const loan of input.loans) if (!loan.closed) consider(loan.startDate);
  return first === null ? null : (first as string).slice(0, 7);
}

export function netWorthHistory(input: NetWorthHistoryInput): NetWorthPoint[] {
  const { accounts, transactions, today } = input;
  const start = firstMonth(input);
  const current = today.slice(0, 7);
  if (start === null || accounts.length + input.loans.length === 0) return [];

  // Months from the later of (first entry, current − months + 1) up to this one.
  const months: string[] = [];
  for (let month = current; month >= start; month = shiftMonth(month, -1)) {
    months.unshift(month);
    if (input.months !== null && months.length >= input.months) break;
  }

  // Closed loans are left out at every point, as Home leaves them out today, so the line ends
  // exactly on Home's number. A loan before its start date is not yet a debt.
  const openLoans = input.loans.filter((loan) => !loan.closed);

  const points: NetWorthPoint[] = [];
  for (const month of months) {
    const date = month === current ? today : datesOfMonth(month).at(-1)!;
    const upTo = transactions.filter((item) => item.date <= date);
    const accountsTotal = sumMoney(computeBalances([...accounts], upTo).map((row) => row.balance));
    let owed = 0;
    let lent = 0;
    for (const loan of openLoans) {
      if (loan.startDate > date) continue;
      const payments = (input.paymentsByLoan.get(loan.id) ?? []).filter((item) => item.date <= date);
      const { balance } = accrue(loan, [...payments], date);
      if (loan.direction === 'owed') owed += balance;
      else lent += balance;
    }
    owed = round2(owed);
    lent = round2(lent);
    // Past market values were never typed, so earlier months count investments at cost.
    const investments = !input.holdings
      ? 0
      : month === current
        ? input.holdings.todayValue
        : holdingsAtCost(input.holdings.items, input.holdings.entriesByHolding, date);
    const netWorth = round2(accountsTotal - owed + lent + investments);
    const previous = points.at(-1);
    points.push({
      month,
      date,
      accounts: accountsTotal,
      owed,
      lent,
      investments,
      netWorth,
      change: previous ? round2(netWorth - previous.netWorth) : null,
    });
  }
  return points;
}
