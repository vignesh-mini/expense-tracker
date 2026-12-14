/**
 * The offline cache, I/O half (lesson 23): AsyncStorage in and out, plus the
 * store subscription that keeps the file fresh. Everything decidable is in
 * cacheCodec.ts; this file only moves bytes.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { decodeCache, encodeCache, pickCacheData, sameCacheData, type CachedData } from './cacheCodec';
import type { AppStore } from './store';

const KEY = 'kanaku:cache';
/** Writes are debounced: a burst of snapshots at launch becomes one write. */
const WRITE_DELAY_MS = 1000;

export async function loadCache(uid: string): Promise<CachedData | null> {
  try {
    return decodeCache(await AsyncStorage.getItem(KEY), uid);
  } catch {
    return null; // a broken cache is the same as no cache
  }
}

export async function clearCache(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // nothing to do: the next write replaces it anyway
  }
}

/**
 * Subscribes to the store and writes the cache whenever the data slices
 * change. Returns a stop function. `store.subscribe` fires after EVERY
 * action, so the cheap reference check in sameCacheData runs often and the
 * expensive JSON.stringify runs rarely.
 */
export function startCacheWriter(store: AppStore, uid: string): () => void {
  let last: CachedData | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const unsubscribe = store.subscribe(() => {
    const next = pickCacheData(store.getState(), last);
    if (sameCacheData(last, next)) return;
    last = next;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      AsyncStorage.setItem(KEY, encodeCache(uid, next)).catch(() => undefined);
    }, WRITE_DELAY_MS);
  });

  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
  };
}
