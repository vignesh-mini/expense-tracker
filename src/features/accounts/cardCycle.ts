/**
 * Credit card billing cycles (lesson 41), PURE: a card, its transactions and
 * today in, the bill out. No clock, no store, no Firebase, so
 * `cardCycle.test.ts` can pin down the 31st in February and a bill paid in parts.
 *
 * How a card bills, in three dates:
 *   statement day  the bank closes the cycle and prints what you owe (say the 25th)
 *   due day        the last day to pay that statement without interest (say the 14th)
 *   the cycle      the days between two statements; what you spend now lands on the NEXT bill
 *
 * Everything is DERIVED from the same transactions as the balance (lesson 15):
 *   the statement amount = what the card owed at the end of the statement day
 *   paid                 = money into the card after that day (bill payments, refunds)
 *   still to pay         = statement − paid, never below zero, never above what is owed now
 * So a bill paid from any screen (the Pay chip, a typed transfer, an SMS) counts at once,
 * and nothing about a cycle is ever stored.
 */
import { addDays, daysBetween } from '@/features/recurring/schedule';
import type { Transaction } from '@/features/expenses/types';
import { daysInMonth } from '@/utils/format';
import { round2 } from '@/utils/money';
import type { Account } from './types';

/** Days before the due date when Home starts showing the bill. */
export const DUE_SOON_DAYS = 5;

/** Days before the due date of the early OS reminder; a second one fires on the day itself. */
export const CARD_REMIND_DAYS_BEFORE = 3;

/** The day `day` of the month `key` ("2026-02"), clamped: a 31st statement closes on 28 Feb. */
function dayOfMonth(key: string, day: number): string {
  return `${key}-${String(Math.min(day, daysInMonth(key))).padStart(2, '0')}`;
}

function shiftKey(key: string, months: number): string {
  const [year, month] = key.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** The latest statement date on or before `date`. */
export function statementOnOrBefore(statementDay: number, date: string): string {
  const thisMonth = dayOfMonth(date.slice(0, 7), statementDay);
  return thisMonth <= date ? thisMonth : dayOfMonth(shiftKey(date.slice(0, 7), -1), statementDay);
}

/** The first statement date AFTER `date`. */
export function statementAfter(statementDay: number, date: string): string {
  const thisMonth = dayOfMonth(date.slice(0, 7), statementDay);
  return thisMonth > date ? thisMonth : dayOfMonth(shiftKey(date.slice(0, 7), 1), statementDay);
}

/**
 * The due date of the statement printed on `statementDate`: the first `dueDay`
 * after it. A due day smaller than the statement day falls in the next month
 * (statement 25 Dec, due 14 Jan); a larger one in the same month (statement
 * 2 Dec, due 22 Dec).
 */
export function dueDateFor(statementDate: string, dueDay: number): string {
  const sameMonth = dayOfMonth(statementDate.slice(0, 7), dueDay);
  return sameMonth > statementDate ? sameMonth : dayOfMonth(shiftKey(statementDate.slice(0, 7), 1), dueDay);
}

/** 'none' = the statement owed nothing; 'paid' = it owed something and is settled. */
export type BillStatus = 'none' | 'paid' | 'due' | 'overdue';

export interface CardBill {
  /** the statement date this bill was printed on */
  statementDate: string;
  dueDate: string;
  /** what the card owed at the end of the statement day */
  amount: number;
  /** money into the card since then */
  paid: number;
  /** what is still to pay before the due date */
  remaining: number;
  status: BillStatus;
  /** days from today to the due date; negative once it has passed */
  daysLeft: number;
}

export interface CardCycle {
  account: Account;
  /** money owed on the card right now (0 when it is in credit) */
  owed: number;
  /** null until the statement day is set on the account */
  cycle: {
    /** the day after the last statement */
    start: string;
    /** the next statement date, which closes this cycle */
    end: string;
    /** charges minus refunds since `start`: what the NEXT bill grows by */
    spent: number;
    /** days until the cycle closes */
    daysLeft: number;
  } | null;
  /** null until both the statement day and the due day are set */
  bill: CardBill | null;
  /** null until the credit limit is set */
  limit: {
    total: number;
    available: number;
    /** owed / limit, 0..1 and above when over the limit */
    used: number;
  } | null;
}

/** Whether the account has billing details worth a cycle screen. */
export function hasBillingDetails(account: Account): boolean {
  return account.type === 'card' && Boolean(account.statementDay);
}

/**
 * The cycle, the last bill and the limit of ONE card. `transactions` is the raw
 * list (selectAllTransactions): a split bill counts in full here, because the
 * whole amount went on the card (lesson 38).
 */
export function cardCycle(account: Account, transactions: readonly Transaction[], today: string): CardCycle {
  // One pass collects the card's movements; amounts are signed from the card's side (+ = owed less).
  const moves: { date: string; amount: number; type: 'charge' | 'refund' | 'payment' }[] = [];
  for (const item of transactions) {
    if (item.accountId === account.id) {
      // income on a card is a refund or cashback; an expense or a transfer OUT (cash withdrawal) is a charge
      if (item.kind === 'income') moves.push({ date: item.date, amount: item.amount, type: 'refund' });
      else moves.push({ date: item.date, amount: -item.amount, type: 'charge' });
    }
    if (item.kind === 'transfer' && item.toAccountId === account.id) {
      moves.push({ date: item.date, amount: item.amount, type: 'payment' });
    }
  }
  const balanceAt = (date: string) =>
    round2(account.openingBalance + moves.reduce((sum, move) => (move.date <= date ? sum + move.amount : sum), 0));

  const owed = Math.max(0, -balanceAt('9999-12-31'));

  let cycle: CardCycle['cycle'] = null;
  let bill: CardBill | null = null;
  const statementDay = account.statementDay ?? null;
  if (statementDay) {
    const last = statementOnOrBefore(statementDay, today);
    const end = statementAfter(statementDay, today);
    // A refund in this cycle lowers the next bill too; a bill payment does not (it pays the last one).
    const spent = moves.reduce(
      (sum, move) => (move.date > last && move.date <= today && move.type !== 'payment' ? sum - move.amount : sum),
      0,
    );
    cycle = { start: addDays(last, 1), end, spent: Math.max(0, round2(spent)), daysLeft: daysBetween(today, end) };

    const dueDay = account.dueDay ?? null;
    if (dueDay) {
      const amount = Math.max(0, -balanceAt(last));
      const paid = round2(
        moves.reduce((sum, move) => (move.date > last && move.amount > 0 ? sum + move.amount : sum), 0),
      );
      const remaining = Math.min(owed, Math.max(0, round2(amount - paid)));
      const dueDate = dueDateFor(last, dueDay);
      const daysLeft = daysBetween(today, dueDate);
      const status: BillStatus = amount <= 0 ? 'none' : remaining <= 0 ? 'paid' : daysLeft < 0 ? 'overdue' : 'due';
      bill = { statementDate: last, dueDate, amount, paid, remaining, status, daysLeft };
    }
  }

  const creditLimit = account.creditLimit ?? null;
  const limit = creditLimit
    ? { total: creditLimit, available: round2(creditLimit - owed), used: owed / creditLimit }
    : null;

  return { account, owed, cycle, bill, limit };
}

/** A bill that wants attention: unpaid and due within DUE_SOON_DAYS, or overdue. */
export function isBillDueSoon(bill: CardBill | null): bill is CardBill {
  return bill !== null && (bill.status === 'overdue' || (bill.status === 'due' && bill.daysLeft <= DUE_SOON_DAYS));
}

/** One OS reminder for a card bill: what to say and on which day (fired at the reminder hour). */
export interface CardReminder {
  name: string;
  remaining: number;
  dueDate: string;
  remindOn: string;
}

/**
 * The reminders the unpaid bills want: one CARD_REMIND_DAYS_BEFORE the due
 * date and one on it, from today on. A paid bill wants none, so paying
 * removes them the next time the reminders are rebuilt.
 */
export function cardReminders(cards: readonly CardCycle[], today: string): CardReminder[] {
  const out: CardReminder[] = [];
  for (const { account, bill } of cards) {
    if (!bill || bill.status !== 'due') continue;
    for (const remindOn of [addDays(bill.dueDate, -CARD_REMIND_DAYS_BEFORE), bill.dueDate]) {
      if (remindOn >= today)
        out.push({ name: account.name, remaining: bill.remaining, dueDate: bill.dueDate, remindOn });
    }
  }
  return out;
}
