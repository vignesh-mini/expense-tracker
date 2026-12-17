/**
 * "How was it paid?" for the Spent filter on the Expenses list: the money is grouped by the TYPE
 * of account it left (cash, bank, credit card, UPI / wallet), not by individual account, because
 * "how much did I put on the card" is the question. Pure, so it is testable without Redux.
 */
import type { AccountType } from '@/features/accounts/types';
import type { Transaction } from './types';

/** An account type, or `none` for an entry with no account (the app worked without accounts at first). */
export type MethodKey = AccountType | 'none';

export interface MethodTotal {
  key: MethodKey;
  total: number;
  count: number;
}

/** Which method an entry was paid by. An account that no longer exists counts as untracked. */
export function methodOf(item: Transaction, accountTypes: Readonly<Record<string, AccountType>>): MethodKey {
  return (item.accountId ? accountTypes[item.accountId] : undefined) ?? 'none';
}

/** Spent per method, biggest first; methods with no entries are left out so no empty chips show. */
export function summarizeByMethod(
  items: readonly Transaction[],
  accountTypes: Readonly<Record<string, AccountType>>,
): MethodTotal[] {
  const buckets = new Map<MethodKey, MethodTotal>();
  for (const item of items) {
    if (item.kind !== 'expense') continue;
    const key = methodOf(item, accountTypes);
    const bucket = buckets.get(key) ?? { key, total: 0, count: 0 };
    bucket.total += item.amount;
    bucket.count += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => b.total - a.total);
}
