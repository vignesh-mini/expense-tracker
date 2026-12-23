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
 *   - KIND: a card bill (CRED, BillDesk) and an ATM withdrawal are TRANSFERS.
 *     The purchases were already counted when they went on the card; counting
 *     the bill again would double the month's spending.
 *   - DATE: the SMS's date, else the day it arrived, never in the future.
 */
import type { Account } from '@/features/accounts/types';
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

/** The category you gave this payee last time, if you ever entered it. */
function learnedCategory(
  transactions: readonly Transaction[],
  kind: TransactionKind,
  payee: string,
): ExpenseCategory | null {
  const key = personKey(payee);
  if (!key) return null;
  return transactions.find((item) => item.kind === kind && personKey(item.title) === key)?.category ?? null;
}

export function draftFromSms(sms: ParsedSms, context: SmsContext): SmsDraft {
  const { accounts, transactions, customHints = [], received } = context;
  const account = matchAccount(accounts, sms.digits, sms.isCard);
  const cards = accounts.filter((item) => item.type === 'card');
  const cash = accounts.find((item) => item.type === 'cash') ?? null;
  const payee = sms.merchant ?? '';
  const date = sms.date && sms.date <= received ? sms.date : received;
  const note = [sms.upiId ? `UPI ${sms.upiId}` : null, sms.ref ? `Ref ${sms.ref}` : null].filter(Boolean).join(' · ');
  const base = { amount: sms.amount, date, note, smsRef: sms.ref, title: payee };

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
    case 'refund':
      return {
        ...base,
        kind: 'income',
        category: learnedCategory(transactions, 'income', payee) ?? (sms.type === 'refund' ? 'refund' : 'other_income'),
        accountId: account?.id ?? null,
        toAccountId: null,
      };
    case 'expense':
      return {
        ...base,
        kind: 'expense',
        category:
          learnedCategory(transactions, 'expense', payee) ?? sms.categoryHint ?? guessCategory(payee, customHints),
        accountId: account?.id ?? null,
        toAccountId: null,
      };
  }
}

export type DuplicateCheck = { kind: 'none' } | { kind: 'same'; id: string } | { kind: 'maybe'; id: string };

/**
 * Was this SMS already entered? The bank reference is certain. Without one, an
 * entry of the same kind, amount, day and account is only LIKELY the same (two
 * ₹20 teas on one day are real), so the screen asks instead of hiding it.
 */
export function findDuplicate(draft: SmsDraft, transactions: readonly Transaction[]): DuplicateCheck {
  if (draft.smsRef) {
    const same = transactions.find((item) => item.smsRef === draft.smsRef);
    if (same) return { kind: 'same', id: same.id };
  }
  const maybe = transactions.find(
    (item) =>
      item.kind === draft.kind &&
      item.amount === draft.amount &&
      item.date === draft.date &&
      (draft.accountId === null || item.accountId === draft.accountId),
  );
  return maybe ? { kind: 'maybe', id: maybe.id } : { kind: 'none' };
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
