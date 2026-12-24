/**
 * A parsed SMS → the values the Add form opens with (lesson 40), PURE: tested
 * in __tests__/smsDraft.test.ts. The form, not this module, saves: every SMS
 * entry is checked by the user first.
 *
 * The decisions, each from the user's own messages:
 *   - ACCOUNT by last digits: "A/c *1823" finds the account whose `lastDigits`
 *     is 1823. Several matches (two banks ending 1823) or none leave it empty
 *     for the user, instead of guessing.
 *   - CATEGORY: what you chose LAST TIME for this payee wins ("Jio" → Bills
 *     once, Bills forever); then the bank's own hint ("Tank's full!" → Petrol);
 *     then the keyword guesser from lesson 14.
 *   - NAME (phase C): entries saved from an SMS keep its raw payee
 *     (`smsPayee`), so if you renamed "PAYTM*SWIGGY" to "Swiggy" once, the
 *     next SMS from that payee opens as "Swiggy", in your category.
 *   - KIND: a card bill (CRED, BillDesk) and an ATM withdrawal are TRANSFERS.
 *     The purchases were already counted when they went on the card; counting
 *     the bill again would double the month's spending.
 *   - DATE: the SMS's date, else the day it arrived, never in the future.
 */
import { computeBalances } from '@/features/accounts/balances';
import type { Account } from '@/features/accounts/types';
import { daysBetween } from '@/features/recurring/schedule';
import { round2 } from '@/utils/money';
import { guessCategory, type CategoryHint } from '@/features/expenses/categorize';
import {
  TRANSFER_CATEGORY,
  type ExpenseCategory,
  type Transaction,
  type TransactionKind,
} from '@/features/expenses/types';
import { personKey, type PersonBalance } from '@/features/splits/split';
import type { ParsedSms } from './smsParser';

/** What the Add form is opened with: plain, serializable values (a navigation param). */
export interface SmsDraft {
  kind: TransactionKind;
  title: string;
  amount: number;
  category: ExpenseCategory;
  accountId: string | null;
  toAccountId: string | null;
  date: string;
  note: string;
  smsRef: string | null;
  /** phase C: the payee as the SMS printed it, saved with the entry for next time */
  smsPayee: string | null;
}

export interface SmsContext {
  accounts: readonly Account[];
  /** every transaction, newest first: for "what did I call this last time" and duplicates */
  transactions: readonly Transaction[];
  customHints?: CategoryHint[];
  /** "YYYY-MM-DD": the day the SMS arrived, or today for a pasted one */
  received: string;
}

/** The one account whose last digits match, or null when none or several do. */
export function matchAccount(accounts: readonly Account[], digits: string | null, isCard: boolean): Account | null {
  if (!digits) return null;
  const matches = accounts.filter(
    (account) => account.lastDigits && (digits.endsWith(account.lastDigits) || account.lastDigits.endsWith(digits)),
  );
  // "1823" on a bank SMS and a card that also ends 1823: the SMS says which kind it is.
  const preferred = matches.filter((account) => (account.type === 'card') === isCard);
  const pool = preferred.length > 0 ? preferred : matches;
  return pool.length === 1 ? pool[0] : null;
}

/**
 * What you made of this payee last time. An entry saved from an SMS with the
 * same raw payee is the surest teacher: its title is the name YOU chose. An
 * entry merely titled like the payee still teaches the category.
 */
export function learnFromPayee(
  transactions: readonly Transaction[],
  kind: TransactionKind,
  payee: string,
): { title: string | null; category: ExpenseCategory } | null {
  const key = personKey(payee);
  if (!key) return null;
  // The list is newest first, so the first match is the latest choice.
  const fromSms = transactions.find((item) => item.kind === kind && item.smsPayee && personKey(item.smsPayee) === key);
  if (fromSms) return { title: fromSms.title, category: fromSms.category };
  const byTitle = transactions.find((item) => item.kind === kind && personKey(item.title) === key);
  return byTitle ? { title: null, category: byTitle.category } : null;
}

export function draftFromSms(sms: ParsedSms, context: SmsContext): SmsDraft {
  const { accounts, transactions, customHints = [], received } = context;
  const account = matchAccount(accounts, sms.digits, sms.isCard);
  const cards = accounts.filter((item) => item.type === 'card');
  const cash = accounts.find((item) => item.type === 'cash') ?? null;
  const payee = sms.merchant ?? '';
  const date = sms.date && sms.date <= received ? sms.date : received;
  const note = [sms.upiId ? `UPI ${sms.upiId}` : null, sms.ref ? `Ref ${sms.ref}` : null].filter(Boolean).join(' · ');
  const base = { amount: sms.amount, date, note, smsRef: sms.ref, title: payee, smsPayee: sms.merchant };

  switch (sms.type) {
    case 'cardBill':
      // Which card was paid is not in a CRED SMS; with exactly one card it can only be that one.
      return {
        ...base,
        kind: 'transfer',
        category: TRANSFER_CATEGORY,
        accountId: account?.id ?? null,
        toAccountId: cards.length === 1 ? cards[0].id : null,
      };
    case 'cardPayment':
      return {
        ...base,
        kind: 'transfer',
        category: TRANSFER_CATEGORY,
        accountId: null,
        toAccountId: account?.id ?? null,
      };
    case 'atm':
      return {
        ...base,
        title: payee || 'ATM',
        kind: 'transfer',
        category: TRANSFER_CATEGORY,
        accountId: account?.id ?? null,
        toAccountId: cash?.id ?? null,
      };
    case 'income':
    case 'refund': {
      const learned = learnFromPayee(transactions, 'income', payee);
      return {
        ...base,
        title: learned?.title ?? payee,
        kind: 'income',
        category: learned?.category ?? (sms.type === 'refund' ? 'refund' : 'other_income'),
        accountId: account?.id ?? null,
        toAccountId: null,
      };
    }
    case 'expense': {
      const learned = learnFromPayee(transactions, 'expense', payee);
      return {
        ...base,
        title: learned?.title ?? payee,
        kind: 'expense',
        category: learned?.category ?? sms.categoryHint ?? guessCategory(payee, customHints),
        accountId: account?.id ?? null,
        toAccountId: null,
      };
    }
  }
}

export type DuplicateCheck = { kind: 'none' } | { kind: 'same'; id: string } | { kind: 'maybe'; id: string };

/** A card bill is paid on one day and reported by the card a day or two later (phase C). */
export const PAIR_WINDOW_DAYS = 3;

/**
 * Was this SMS already entered? The bank reference is certain. Without one, an
 * entry of the same kind, amount, day and account is only LIKELY the same (two
 * ₹20 teas on one day are real), so the screen asks instead of hiding it.
 *
 * Phase C: a card bill sends TWO SMS for one payment, the bank's "paid via
 * CRED" and the card's "payment received", often days apart and each knowing
 * only its own side. So a transfer matches within PAIR_WINDOW_DAYS on either
 * side it knows: the same money leaving the same bank, or reaching the same card.
 */
export function findDuplicate(draft: SmsDraft, transactions: readonly Transaction[]): DuplicateCheck {
  if (draft.smsRef) {
    const same = transactions.find((item) => item.smsRef === draft.smsRef);
    if (same) return { kind: 'same', id: same.id };
  }
  const isTransfer = draft.kind === 'transfer';
  const maybe = transactions.find(
    (item) =>
      item.kind === draft.kind &&
      item.amount === draft.amount &&
      (isTransfer ? Math.abs(daysBetween(item.date, draft.date)) <= PAIR_WINDOW_DAYS : item.date === draft.date) &&
      (draft.accountId === null || item.accountId === draft.accountId) &&
      (!isTransfer || draft.toAccountId === null || item.toAccountId === draft.toAccountId),
  );
  return maybe ? { kind: 'maybe', id: maybe.id } : { kind: 'none' };
}

/**
 * The two SMS of one card bill, side by side in the list (phase C): the bank's
 * "card bill" and the card's "card payment" for the same amount within
 * PAIR_WINDOW_DAYS. Returns, for each card payment index, the card bill index
 * it belongs to. Each bill pairs once, with the closest date.
 */
export function pairCardSms(drafts: readonly ({ type: string; draft: SmsDraft } | null)[]): Map<number, number> {
  const pairs = new Map<number, number>();
  const used = new Set<number>();
  for (let p = 0; p < drafts.length; p++) {
    const payment = drafts[p];
    if (payment?.type !== 'cardPayment') continue;
    let bestIndex = -1;
    let bestGap = Infinity;
    for (let b = 0; b < drafts.length; b++) {
      const bill = drafts[b];
      if (bill?.type !== 'cardBill' || used.has(b) || bill.draft.amount !== payment.draft.amount) continue;
      const gap = Math.abs(daysBetween(bill.draft.date, payment.draft.date));
      if (gap <= PAIR_WINDOW_DAYS && gap < bestGap) {
        bestIndex = b;
        bestGap = gap;
      }
    }
    if (bestIndex >= 0) {
      used.add(bestIndex);
      pairs.set(p, bestIndex);
    }
  }
  return pairs;
}

/** What the bank says the balance is after this SMS, next to what the app will show (phase C). */
export interface BalanceCheck {
  accountId: string;
  /** the "Avl Bal" in the SMS */
  bank: number;
  /** the app's balance at the end of that day, with this entry */
  app: number;
  /** bank − app: how far the opening balance would have to move */
  delta: number;
}

/**
 * Many banks print the balance after the payment ("Avl Bal Rs 12,345.67"). If
 * the app disagrees by a rupee or more, an entry is missing or an opening
 * balance is off, and the screen can offer to line them up.
 *
 * The app side is the balance at the end of the SMS's day (lesson 15's
 * opening + movements up to that date) plus this entry when it is not saved
 * yet. Only bank accounts: a card SMS prints the available LIMIT, not a balance.
 */
export function checkBalance(
  bankBalance: number | null,
  draft: SmsDraft,
  accounts: readonly Account[],
  transactions: readonly Transaction[],
  added: boolean,
): BalanceCheck | null {
  if (bankBalance === null || !draft.accountId) return null;
  const account = accounts.find((item) => item.id === draft.accountId);
  if (!account || account.type === 'card') return null;
  const [row] = computeBalances(
    [account],
    transactions.filter((item) => item.date <= draft.date),
  );
  // The SMS's account is where the money LEFT (expense, transfer out) or ARRIVED (income).
  const effect = added ? 0 : draft.kind === 'income' ? draft.amount : -draft.amount;
  const app = round2(row.balance + effect);
  const delta = round2(bankBalance - app);
  return Math.abs(delta) < 1 ? null : { accountId: account.id, bank: bankBalance, app, delta };
}

/**
 * Money in from someone you split a bill with is probably them paying back.
 * Banks print names their own way ("DIVYA N" for Divya), so the FIRST word is
 * compared. Only someone who still owes you is offered.
 */
export function matchPerson(people: readonly PersonBalance[], payee: string | null): PersonBalance | null {
  const first = personKey(payee ?? '').split(' ')[0];
  if (!first) return null;
  return people.find((person) => person.balance > 0 && person.key.split(' ')[0] === first) ?? null;
}
