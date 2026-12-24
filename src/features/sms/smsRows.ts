/**
 * Messages → what the Bank SMS screen shows (lesson 40), PURE: tested in
 * __tests__/smsRows.test.ts. The pasted SMS (phase A) and the phone's waiting
 * list (phase B) go through the same function, so they look and behave alike.
 */
import type { Account } from '@/features/accounts/types';
import type { CategoryHint } from '@/features/expenses/categorize';
import type { Transaction } from '@/features/expenses/types';
import type { PersonBalance } from '@/features/splits/split';
import { toISODate } from '@/utils/format';
import {
  checkBalance,
  draftFromSms,
  findDuplicate,
  matchAccount,
  matchPerson,
  pairCardSms,
  type BalanceCheck,
  type SmsDraft,
} from './smsDraft';
import { parseSms, type ParsedSms, type SkipReason } from './smsParser';

export interface SmsMessage {
  /** the phone's queue id; null for a pasted message */
  id: string | null;
  body: string;
  /** ms since epoch, or null when unknown (pasted) */
  receivedAt: number | null;
}

export interface SmsRowsContext {
  accounts: readonly Account[];
  transactions: readonly Transaction[];
  people: readonly PersonBalance[];
  customHints: CategoryHint[];
}

export type SmsRow =
  | { kind: 'skip'; id: string | null; message: string; reason: SkipReason }
  | {
      kind: 'entry';
      id: string | null;
      sms: ParsedSms;
      draft: SmsDraft;
      /** the saved entry this SMS already is (same bank reference) */
      sameId: string | null;
      /** an entry with the same amount, day and account exists */
      maybe: boolean;
      /** digits the SMS names that no account is linked to */
      unlinked: string | null;
      /** a split friend who still owes you, when this is money in from them */
      person: PersonBalance | null;
      /** phase C: this card's "payment received" is the other half of a card bill SMS in the list */
      pairedWithBill: boolean;
      /** phase C: the SMS's "Avl Bal" disagrees with the app by a rupee or more */
      balance: BalanceCheck | null;
    };

type EntryRow = Extract<SmsRow, { kind: 'entry' }>;

export function buildSmsRows(messages: readonly SmsMessage[], context: SmsRowsContext, today: string): SmsRow[] {
  const { accounts, transactions, people, customHints } = context;
  const rows = messages.map(({ id, body, receivedAt }): SmsRow => {
    const parsed = parseSms(body);
    if (!parsed.ok) return { kind: 'skip', id, message: body, reason: parsed.reason };
    const { sms } = parsed;
    // The day it ARRIVED fills in for banks that print no date (BOBCARD); a paste has no such day.
    const arrived = receivedAt ? toISODate(new Date(receivedAt)) : today;
    const draft = draftFromSms(sms, {
      accounts,
      transactions,
      customHints,
      received: arrived < today ? arrived : today,
    });
    const duplicate = findDuplicate(draft, transactions);
    return {
      kind: 'entry',
      id,
      sms,
      draft,
      sameId: duplicate.kind === 'same' ? duplicate.id : null,
      maybe: duplicate.kind === 'maybe',
      unlinked: sms.digits && !matchAccount(accounts, sms.digits, sms.isCard) ? sms.digits : null,
      person: sms.type === 'income' ? matchPerson(people, sms.merchant) : null,
      pairedWithBill: false,
      // "Looks already added" leaves it unclear whether the entry is in the balance, so no check then.
      balance:
        duplicate.kind === 'maybe'
          ? null
          : checkBalance(sms.balance, draft, accounts, transactions, duplicate.kind === 'same'),
    };
  });

  // Phase C: the bank's "card bill" and the card's "payment received" are ONE payment. The bill
  // row gets the card from its partner (a CRED SMS never says which card) and is the one to add;
  // the partner says so instead of offering a second transfer.
  const pairs = pairCardSms(
    rows.map((row) => (row.kind === 'entry' ? { type: row.sms.type, draft: row.draft } : null)),
  );
  for (const [paymentIndex, billIndex] of pairs) {
    const bill = rows[billIndex] as EntryRow;
    const payment = rows[paymentIndex] as EntryRow;
    rows[billIndex] = {
      ...bill,
      draft: { ...bill.draft, toAccountId: bill.draft.toAccountId ?? payment.draft.toAccountId },
    };
    rows[paymentIndex] = { ...payment, pairedWithBill: true };
  }
  return rows;
}

/**
 * Which queued SMS are worth keeping on the phone's list: ones that read as a
 * payment and are not in the ledger yet. The rest (a statement the native gate
 * let through, an SMS whose entry was saved from another phone) are dropped.
 */
export function planInbox<T extends { body: string }>(
  items: readonly T[],
  transactions: readonly Transaction[],
): { keep: T[]; drop: T[] } {
  const refs = new Set(transactions.map((item) => item.smsRef).filter(Boolean));
  const keep: T[] = [];
  const drop: T[] = [];
  for (const item of items) {
    const parsed = parseSms(item.body);
    if (!parsed.ok || (parsed.sms.ref && refs.has(parsed.sms.ref))) drop.push(item);
    else keep.push(item);
  }
  return { keep, drop };
}
