/**
 * The offline cache, PURE half (lesson 23): what to keep, how to serialise
 * it, and when to trust it back. No AsyncStorage here, so cacheCodec.test.ts
 * can cover every rule.
 *
 * Why a cache at all: the Firebase JS SDK on React Native keeps Firestore
 * data in MEMORY only. Close the app, open it on a train, and every list is
 * empty until the network returns. Writing the last known data to disk and
 * reading it back before the listeners connect fixes the cold start.
 */
import type { Account } from '@/features/accounts/types';
import type { Budget } from '@/features/budgets/types';
import type { CustomCategory } from '@/features/categories/types';
import type { Transaction } from '@/features/expenses/types';
import type { Goal } from '@/features/goals/types';
import type { Holding } from '@/features/investments/types';
import type { Loan } from '@/features/loans/types';
import type { RecurringRule } from '@/features/recurring/types';

export const CACHE_VERSION = 1;

export interface CachedData {
  expenses: Transaction[];
  accounts: Account[];
  recurring: RecurringRule[];
  loans: Loan[];
  goals: Goal[];
  /** lesson 54; added after version 1, so decode defaults it to [] */
  holdings: Holding[];
  categories: CustomCategory[];
  /** category ids removed from the pickers; added after version 1, so decode defaults it to [] */
  hiddenCategories: string[];
  budget: Budget;
}

interface Envelope {
  version: number;
  uid: string;
  savedAt: string;
  data: CachedData;
}

/** 'cached' = showing the offline cache while the first snapshot is still on its way. */
type LoadStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

/** The slices the cache reads: a structural type RootState satisfies, so no store import. */
export interface CacheSlices {
  expenses: { items: Transaction[]; status: LoadStatus };
  accounts: { items: Account[]; status: LoadStatus };
  recurring: { items: RecurringRule[]; status: LoadStatus };
  loans: { items: Loan[]; status: LoadStatus };
  goals: { items: Goal[]; status: LoadStatus };
  holdings: { items: Holding[]; status: LoadStatus };
  categories: { items: CustomCategory[]; hidden: string[]; status: LoadStatus };
  budget: { budget: Budget; status: LoadStatus };
}

/**
 * What to write. A slice that has not received its first snapshot yet keeps
 * whatever the cache held before (`previous`), so a launch that is killed
 * half-way through loading cannot wipe a good cache with empty lists.
 */
export function pickCacheData(state: CacheSlices, previous: CachedData | null): CachedData {
  const keep = <K extends keyof CachedData>(key: K, status: LoadStatus, fresh: CachedData[K]): CachedData[K] =>
    status === 'succeeded' ? fresh : (previous?.[key] ?? fresh);
  return {
    expenses: keep('expenses', state.expenses.status, state.expenses.items),
    accounts: keep('accounts', state.accounts.status, state.accounts.items),
    recurring: keep('recurring', state.recurring.status, state.recurring.items),
    loans: keep('loans', state.loans.status, state.loans.items),
    goals: keep('goals', state.goals.status, state.goals.items),
    holdings: keep('holdings', state.holdings.status, state.holdings.items),
    categories: keep('categories', state.categories.status, state.categories.items),
    hiddenCategories: keep('hiddenCategories', state.categories.status, state.categories.hidden),
    budget: keep('budget', state.budget.status, state.budget.budget),
  };
}

/** Reference equality per key is enough: slices replace arrays, never mutate them in place. */
export function sameCacheData(a: CachedData | null, b: CachedData): boolean {
  return a !== null && (Object.keys(b) as (keyof CachedData)[]).every((key) => a[key] === b[key]);
}

export function encodeCache(uid: string, data: CachedData, savedAt = new Date().toISOString()): string {
  const envelope: Envelope = { version: CACHE_VERSION, uid, savedAt, data };
  return JSON.stringify(envelope);
}

/**
 * Back from disk, or null when there is nothing usable: missing, corrupt,
 * written by an older format, or (the important one) written for a DIFFERENT
 * user on a shared phone.
 */
export function decodeCache(raw: string | null, uid: string): CachedData | null {
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw) as Partial<Envelope>;
    if (envelope.version !== CACHE_VERSION || envelope.uid !== uid || !envelope.data) return null;
    const { data } = envelope;
    const lists: (keyof CachedData)[] = ['expenses', 'accounts', 'recurring', 'loans', 'goals', 'categories'];
    if (!lists.every((key) => Array.isArray(data[key])) || typeof data.budget !== 'object' || !data.budget) {
      return null;
    }
    // An older cache has no hiddenCategories or holdings: empty, not a reason to throw the cache away.
    return {
      ...data,
      hiddenCategories: Array.isArray(data.hiddenCategories) ? data.hiddenCategories : [],
      holdings: Array.isArray(data.holdings) ? data.holdings : [],
    };
  } catch {
    return null;
  }
}
