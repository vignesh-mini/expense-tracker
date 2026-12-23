/**
 * Split bills (lesson 38), PURE: tested in __tests__/split.test.ts.
 *
 * The model, in one paragraph: you paid ₹1,200 for dinner with three friends.
 * ONE expense is saved for ₹1,200, because that is what left your account, with
 * `split: [{ name: 'Arun', amount: 300 }, ...]` for the others' parts. Your
 * SPENDING is what is left, ₹300 (`ownAmount`). When Arun pays you back, a
 * "settle up" entry is saved: kind income, `settledWith: 'Arun'`, category
 * SETTLEMENT_CATEGORY. It puts the money back in your account, but it is NOT
 * income (`isSettlement`), because it was your money all along.
 *
 * So account balances use `amount` as before, and every "spent" or "income"
 * total goes through the two helpers below. Who owes what is never stored: it
 * is derived from those entries by `personBalances`, like account balances.
 */
import { SETTLEMENT_CATEGORY, type SplitShare, type Transaction } from '@/features/expenses/types';
import { round2, sumMoney } from '@/utils/money';

/** What the other people owe for this bill; 0 for anything that is not a split expense. */
export function othersShare(item: Pick<Transaction, 'kind' | 'split'>): number {
  if (item.kind !== 'expense' || !item.split?.length) return 0;
  return sumMoney(item.split.map((share) => share.amount));
}

/** YOUR spending in this entry: the bill minus the others' parts (the whole amount when not split). */
export function ownAmount(item: Pick<Transaction, 'kind' | 'amount' | 'split'>): number {
  const others = othersShare(item);
  return others === 0 ? item.amount : round2(item.amount - others);
}

/** A friend paying you back: money in, but not income. */
export function isSettlement(item: Pick<Transaction, 'kind' | 'settledWith' | 'category'>): boolean {
  return item.kind === 'income' && (Boolean(item.settledWith) || item.category === SETTLEMENT_CATEGORY);
}

/** How much an entry adds to "spent": your share of an expense, nothing for other kinds. */
export function spentAmount(item: Transaction): number {
  return item.kind === 'expense' ? ownAmount(item) : 0;
}

/** How much an entry adds to "income": nothing for a settle-up. */
export function incomeAmount(item: Transaction): number {
  return item.kind === 'income' && !isSettlement(item) ? item.amount : 0;
}

/** "Arun", " arun " and "ARUN" are one person. The name SHOWN is the latest spelling used. */
export function personKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * An even split between you and `people` others, in paise so nothing is lost:
 * ₹1,000 between three is 333.33 each for them and 333.34 for you. The
 * leftover paisa stays with you, because you are the one who paid.
 */
export function equalShares(total: number, people: number): number[] {
  if (people <= 0 || total <= 0) return [];
  const eachPaise = Math.floor(Math.round(total * 100) / (people + 1));
  return Array.from({ length: people }, () => eachPaise / 100);
}

/** What the form holds while typing: amounts stay strings until saved. */
export interface ShareDraft {
  name: string;
  amount: string;
}

/**
 * The shares the form would save. Until the user types an amount (`custom`
 * false), everyone gets an even part of the CURRENT bill, so changing the
 * amount or adding a person re-splits by itself.
 */
export function resolveShares(total: number, drafts: readonly ShareDraft[], custom: boolean): SplitShare[] {
  const even = equalShares(total, drafts.length);
  return drafts.map((draft, i) => ({
    name: draft.name.trim().replace(/\s+/g, ' '),
    amount: custom ? round2(Number(draft.amount) || 0) : (even[i] ?? 0),
  }));
}

export type ShareProblem = 'name' | 'amount' | 'tooMuch' | null;

/** Why a split cannot be saved, or null. Your own share may be 0 (you paid for them), never below. */
export function shareProblem(total: number, shares: readonly SplitShare[]): ShareProblem {
  if (shares.some((share) => !share.name.trim())) return 'name';
  if (shares.some((share) => !(share.amount > 0))) return 'amount';
  if (sumMoney(shares.map((share) => share.amount)) > total) return 'tooMuch';
  return null;
}

export interface PersonEntry {
  transaction: Transaction;
  /** what this entry adds to what they owe you: their share (+) or what they paid back (−) */
  change: number;
}

export interface PersonBalance {
  key: string;
  /** the latest spelling used */
  name: string;
  /** their shares of every bill */
  shared: number;
  /** what they have paid back */
  paidBack: number;
  /** shared − paidBack: what they owe you now (negative = they paid more than their share) */
  balance: number;
  /** newest first */
  entries: PersonEntry[];
  lastDate: string;
}

/**
 * Everyone you have split with, from the transactions alone. Biggest balance
 * first, then the most recent; people who are settled stay in the list (their
 * history matters) but sort after anyone who still owes.
 */
export function personBalances(transactions: readonly Transaction[]): PersonBalance[] {
  const people = new Map<string, PersonBalance>();
  const touch = (name: string, transaction: Transaction, change: number) => {
    const key = personKey(name);
    if (!key) return;
    const person = people.get(key) ?? {
      key,
      name: name.trim(),
      shared: 0,
      paidBack: 0,
      balance: 0,
      entries: [],
      lastDate: '',
    };
    if (change > 0) person.shared += change;
    else person.paidBack -= change;
    person.entries.push({ transaction, change });
    if (transaction.date >= person.lastDate) {
      person.lastDate = transaction.date;
      person.name = name.trim();
    }
    people.set(key, person);
  };

  for (const item of transactions) {
    if (item.kind === 'expense') {
      for (const share of item.split ?? []) touch(share.name, item, share.amount);
    } else if (item.kind === 'income' && item.settledWith) {
      touch(item.settledWith, item, -item.amount);
    }
  }

  return [...people.values()]
    .map((person) => ({
      ...person,
      shared: round2(person.shared),
      paidBack: round2(person.paidBack),
      balance: round2(person.shared - person.paidBack),
      entries: [...person.entries].sort(
        (a, b) =>
          b.transaction.date.localeCompare(a.transaction.date) ||
          b.transaction.createdAt.localeCompare(a.transaction.createdAt),
      ),
    }))
    .sort(
      (a, b) =>
        Number(b.balance !== 0) - Number(a.balance !== 0) ||
        b.balance - a.balance ||
        b.lastDate.localeCompare(a.lastDate) ||
        a.name.localeCompare(b.name),
    );
}
