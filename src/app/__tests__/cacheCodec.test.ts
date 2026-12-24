import type { Account } from '@/features/accounts/types';
import {
  decodeCache,
  encodeCache,
  pickCacheData,
  sameCacheData,
  type CachedData,
  type CacheSlices,
} from '../cacheCodec';

const budget = { monthlyLimit: null, categoryLimits: {} };
const empty: CachedData = {
  expenses: [],
  accounts: [],
  recurring: [],
  loans: [],
  goals: [],
  holdings: [],
  categories: [],
  hiddenCategories: [],
  budget,
};

function slices(overrides: Partial<CacheSlices> = {}): CacheSlices {
  return {
    expenses: { items: [], status: 'succeeded' },
    accounts: { items: [], status: 'succeeded' },
    recurring: { items: [], status: 'succeeded' },
    loans: { items: [], status: 'succeeded' },
    goals: { items: [], status: 'succeeded' },
    holdings: { items: [], status: 'succeeded' },
    categories: { items: [], hidden: [], status: 'succeeded' },
    budget: { budget, status: 'succeeded' },
    ...overrides,
  };
}

const account = (id: string) => ({ id }) as Account;

describe('encodeCache / decodeCache', () => {
  it('round-trips for the same user and refuses another user, another version, or junk', () => {
    const raw = encodeCache('u1', empty);
    expect(decodeCache(raw, 'u1')).toEqual(empty);
    expect(decodeCache(raw, 'u2')).toBeNull();
    expect(decodeCache(raw.replace('"version":1', '"version":0'), 'u1')).toBeNull();
    expect(decodeCache('not json', 'u1')).toBeNull();
    expect(decodeCache(null, 'u1')).toBeNull();
    expect(decodeCache(JSON.stringify({ version: 1, uid: 'u1', data: { expenses: 'nope' } }), 'u1')).toBeNull();
  });

  it('reads a cache written before hiddenCategories existed as "nothing hidden"', () => {
    const { hiddenCategories: _dropped, ...older } = empty;
    const raw = JSON.stringify({ version: 1, uid: 'u1', savedAt: '', data: older });
    expect(decodeCache(raw, 'u1')?.hiddenCategories).toEqual([]);
  });

  it('reads a cache written before holdings existed (lesson 54) as "no holdings"', () => {
    const { holdings: _dropped, ...older } = empty;
    const raw = JSON.stringify({ version: 1, uid: 'u1', savedAt: '', data: older });
    expect(decodeCache(raw, 'u1')?.holdings).toEqual([]);
  });
});

describe('pickCacheData', () => {
  const previous: CachedData = { ...empty, accounts: [account('a1')] };

  it('keeps the previous value for a slice that has not loaded yet', () => {
    const picked = pickCacheData(slices({ accounts: { items: [], status: 'loading' } }), previous);
    expect(picked.accounts).toBe(previous.accounts);
  });

  it('takes the fresh value once the slice has loaded', () => {
    const fresh = [account('a2')];
    const picked = pickCacheData(slices({ accounts: { items: fresh, status: 'succeeded' } }), previous);
    expect(picked.accounts).toBe(fresh);
  });
});

describe('sameCacheData', () => {
  it('compares by reference per key, so an unchanged store costs nothing', () => {
    const a = pickCacheData(slices(), null);
    expect(sameCacheData(null, a)).toBe(false);
    expect(sameCacheData(a, { ...a })).toBe(true);
    expect(sameCacheData(a, { ...a, accounts: [] })).toBe(false); // a new array is a change
  });
});
