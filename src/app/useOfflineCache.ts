/**
 * Mounted once in RootNavigator (lesson 23). When a user signs in: read the
 * cache for that uid and hand it to the slices, then keep writing it as data
 * changes. When they sign out: stop writing and delete the file, so the next
 * person on this phone starts clean.
 */
import { useEffect, useRef } from 'react';
import { selectLedgerUid } from '@/features/household/selectors';
import { clearCache, loadCache, startCacheWriter } from './cache';
import { cacheRestored } from './cacheActions';
import { useAppDispatch, useAppSelector } from './hooks';
import { store } from './store';

export function useOfflineCache(): void {
  const dispatch = useAppDispatch();
  // Lesson 25: the cache follows the LEDGER being viewed, so switching households swaps it too.
  const uid = useAppSelector(selectLedgerUid);
  // A ref, not state: remembering the last uid must not cause a render.
  const previousUid = useRef<string | null>(null);

  useEffect(() => {
    if (!uid) {
      if (previousUid.current) void clearCache(); // an explicit sign-out, not the initial null
      previousUid.current = null;
      return;
    }
    previousUid.current = uid;

    let cancelled = false;
    loadCache(uid).then((data) => {
      if (!cancelled && data) dispatch(cacheRestored(data));
    });
    const stopWriting = startCacheWriter(store, uid);

    return () => {
      cancelled = true;
      stopWriting();
    };
  }, [uid, dispatch]);
}
