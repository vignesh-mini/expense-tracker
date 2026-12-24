/**
 * The bill calendar (lesson 46), PURE: every due date the app already knows
 * about, gathered into one month. Tested in __tests__/billCalendar.test.ts.
 *
 * Nothing new is computed here. Each source keeps its own maths and this
 * module only places the results on dates:
 *
 *   rule          recurring rules (lesson 18): every due date in the month; done once entered
 *   loan          EMIs of loans WITHOUT a rule (a loan with an EMI rule shows up as the rule)
 *   card          the statement due in the month (cardCycle.ts, lesson 41), and the next one
 *                 as an estimate of what this cycle has spent so far
 *   fund          a sinking fund's due date (lesson 44); done when the fund is ready
 *   subscription  a payment that looks like it repeats but has no rule (lesson 43): expected
 *
 * Statuses: done (entered, paid or ready), due (still ahead), overdue (date
 * passed, nothing entered), expected (an estimate, not a commitment).
 */
import { dueDateFor, type CardCycle } from '@/features/accounts/cardCycle';
import type { Transaction } from '@/features/expenses/types';
import type { GoalSummary } from '@/features/goals/math';
import type { LoanSummary } from '@/features/loans/math';
import type { RepeatSuggestion } from '@/features/recurring/repeats';
import { addDays, isEnteredForPeriod, occurrence } from '@/features/recurring/schedule';
import type { RecurringRule } from '@/features/recurring/types';
import { daysInMonth } from '@/utils/format';
import { sumMoney } from '@/utils/money';

export type BillSource = 'rule' | 'loan' | 'card' | 'fund' | 'subscription';
export type BillStatus = 'done' | 'due' | 'overdue' | 'expected';

export interface BillEvent {
  key: string;
  date: string;
  source: BillSource;
  title: string;
  amount: number;
  /** money out, money in (a salary rule), or between your own accounts */
  direction: 'out' | 'in' | 'transfer';
  status: BillStatus;
  /** the rule, loan, account, goal or suggestion this came from, for the tap */
  refId: string;
  /** remind-only rule (lesson 21): entering it is up to you */
  manual: boolean;
}

export interface BillCalendarInput {
  month: string;
  today: string;
  rules: readonly RecurringRule[];
  transactions: readonly Transaction[];
  loans: readonly LoanSummary[];
  cards: readonly CardCycle[];
  goals: readonly GoalSummary[];
  repeats: readonly RepeatSuggestion[];
}

/** Guards the occurrence walk, like schedule.ts. */
const MAX_OCCURRENCES = 1000;

const pending = (date: string, today: string): BillStatus => (date < today ? 'overdue' : 'due');

export function billCalendar(input: BillCalendarInput): BillEvent[] {
  const { month, today, rules, transactions } = input;
  const first = `${month}-01`;
  const last = `${month}-${String(daysInMonth(month)).padStart(2, '0')}`;
  const inMonth = (date: string | null): date is string => date !== null && date >= first && date <= last;
  const events: BillEvent[] = [];

  for (const rule of rules) {
    if (rule.paused) continue;
    for (let n = 0; n < MAX_OCCURRENCES; n++) {
      const due = occurrence(rule, n);
      if (due > last || (rule.endDate && due > rule.endDate)) break;
      if (due < first) continue;
      events.push({
        key: `rule|${rule.id}|${due}`,
        date: due,
        source: 'rule',
        title: rule.title,
        amount: rule.amount,
        direction: rule.kind === 'income' ? 'in' : rule.kind === 'transfer' ? 'transfer' : 'out',
        status: isEnteredForPeriod(rule, transactions, due) ? 'done' : pending(due, today),
        refId: rule.id,
        manual: rule.mode === 'manual',
      });
    }
  }

  // A loan whose EMI already has a rule is shown once, as the rule (same as Home's Upcoming).
  const coveredByRule = new Set(rules.filter((rule) => !rule.paused && rule.loanId).map((rule) => rule.loanId));
  for (const { loan, remaining } of input.loans) {
    if (loan.closed || remaining === 0 || !loan.dueDay || !loan.emi || coveredByRule.has(loan.id)) continue;
    const due = `${month}-${String(Math.min(loan.dueDay, daysInMonth(month))).padStart(2, '0')}`;
    if (due < loan.startDate) continue;
    const paid = transactions.some((item) => item.loanId === loan.id && item.date.startsWith(month));
    events.push({
      key: `loan|${loan.id}|${due}`,
      date: due,
      source: 'loan',
      title: loan.title,
      amount: loan.emi,
      direction: loan.direction === 'owed' ? 'out' : 'in',
      status: paid ? 'done' : pending(due, today),
      refId: loan.id,
      manual: false,
    });
  }

  for (const { account, bill, cycle } of input.cards) {
    if (bill && bill.status !== 'none' && inMonth(bill.dueDate)) {
      events.push({
        key: `card|${account.id}|${bill.dueDate}`,
        date: bill.dueDate,
        source: 'card',
        title: account.name,
        amount: bill.status === 'paid' ? bill.amount : bill.remaining,
        direction: 'transfer',
        status: bill.status === 'paid' ? 'done' : pending(bill.dueDate, today),
        refId: account.id,
        manual: false,
      });
    }
    // The bill the open cycle will become: due after the NEXT statement, amount so far.
    if (cycle && account.dueDay && cycle.spent > 0) {
      const nextDue = dueDateFor(cycle.end, account.dueDay);
      if (inMonth(nextDue)) {
        events.push({
          key: `card|${account.id}|${nextDue}`,
          date: nextDue,
          source: 'card',
          title: account.name,
          amount: cycle.spent,
          direction: 'transfer',
          status: 'expected',
          refId: account.id,
          manual: false,
        });
      }
    }
  }

  for (const summary of input.goals) {
    if (!summary.repeating || summary.goal.closed || !inMonth(summary.dueDate)) continue;
    events.push({
      key: `fund|${summary.goal.id}|${summary.dueDate}`,
      date: summary.dueDate,
      source: 'fund',
      title: summary.goal.title,
      amount: summary.goal.targetAmount,
      direction: 'out',
      status: summary.remaining === 0 ? 'done' : pending(summary.dueDate, today),
      refId: summary.goal.id,
      manual: false,
    });
  }

  for (const repeat of input.repeats) {
    if (!inMonth(repeat.nextDate)) continue;
    events.push({
      key: `subscription|${repeat.key}|${repeat.nextDate}`,
      date: repeat.nextDate,
      source: 'subscription',
      title: repeat.title,
      amount: repeat.amount,
      direction: 'out',
      status: 'expected',
      refId: repeat.key,
      manual: false,
    });
  }

  return events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export interface CalendarTotals {
  /** everything going out (or to a card) in the month, done or not */
  out: number;
  /** what is still to pay: due or overdue, money out or to a card */
  stillToPay: number;
  /** due, overdue or expected from today through the next 6 days */
  nextSevenDays: number;
}

/** The three numbers on top of the calendar. Money in (a salary rule) is not a bill. */
export function calendarTotals(events: readonly BillEvent[], today: string): CalendarTotals {
  const outgoing = events.filter((event) => event.direction !== 'in');
  const weekEnd = addDays(today, 6);
  return {
    out: sumMoney(outgoing.map((event) => event.amount)),
    stillToPay: sumMoney(
      outgoing.filter((event) => event.status === 'due' || event.status === 'overdue').map((event) => event.amount),
    ),
    nextSevenDays: sumMoney(
      outgoing
        .filter(
          (event) =>
            event.status !== 'done' && event.date <= weekEnd && (event.date >= today || event.status === 'overdue'),
        )
        .map((event) => event.amount),
    ),
  };
}

/** The month as weeks of 7 cells (Sunday first, like the phone's calendar); null pads the edges. */
export function monthGrid(month: string): (string | null)[][] {
  const days = daysInMonth(month);
  const firstWeekday = new Date(`${month}-01T00:00:00`).getDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}
