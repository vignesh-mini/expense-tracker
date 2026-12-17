/**
 * "How was it paid?" for the Spent filter on the Expenses list: the money is grouped by the ACCOUNT
 * it left, so two credit cards show as two chips ("HDFC Regalia", "SBI Card") instead of one lump
 * "Credit card". The account's type only decides the chip's icon and colour. Pure, so it is
 * testable without Redux.
 */
import type { AccountType } from '@/features/accounts/types';
import type { Transaction } from './types';

/** What the filter needs to know about an account. */
export interface PayingAccount {
  name: string;
  type: AccountType;
}

/** An account id, or `none` for an entry with no account (the app worked without accounts at first). */
export type MethodKey = string;
export const UNTRACKED: MethodKey = 'none';

export interface MethodTotal {
  key: MethodKey;
  total: number;
  count: number;
}

/** Which account an entry was paid from. An account that no longer exists counts as untracked. */
export function methodOf(item: Transaction, accounts: Readonly<Record<string, PayingAccount>>): MethodKey {
  return item.accountId && accounts[item.accountId] ? item.accountId : UNTRACKED;
}

/** Spent per account, biggest first; accounts with no entries are left out so no empty chips show. */
export function summarizeByMethod(
  items: readonly Transaction[],
  accounts: Readonly<Record<string, PayingAccount>>,
): MethodTotal[] {
  const buckets = new Map<MethodKey, MethodTotal>();
  for (const item of items) {
    if (item.kind !== 'expense') continue;
    const key = methodOf(item, accounts);
    const bucket = buckets.get(key) ?? { key, total: 0, count: 0 };
    bucket.total += item.amount;
    bucket.count += 1;
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => b.total - a.total);
}
