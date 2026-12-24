/**
 * Keeps "Not a repeat" and AsyncStorage in step (lesson 43), the same two
 * one-way effects as useNotificationsSync: load the ledger's list when the
 * ledger changes, write it back whenever it changes. Mounted in AppTabs.
 */
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectLedgerUid } from '@/features/household/selectors';
import { loadDismissedRepeats, saveDismissedRepeats } from './repeatsService';
import { dismissedRepeatsLoaded, selectDismissedRepeats, selectDismissedRepeatsUid } from './repeatsSlice';

export function useDismissedRepeats(): void {
  const dispatch = useAppDispatch();
  const ledgerUid = useAppSelector(selectLedgerUid);
  const loadedUid = useAppSelector(selectDismissedRepeatsUid);
  const dismissed = useAppSelector(selectDismissedRepeats);

  // storage -> store, once per ledger
  useEffect(() => {
    if (!ledgerUid || loadedUid === ledgerUid) return;
    let cancelled = false;
    void loadDismissedRepeats(ledgerUid).then((keys) => {
      if (!cancelled) dispatch(dismissedRepeatsLoaded({ uid: ledgerUid, keys }));
    });
    return () => {
      cancelled = true;
    };
  }, [ledgerUid, loadedUid, dispatch]);

  // store -> storage, on every change to the loaded ledger's list
  useEffect(() => {
    if (!ledgerUid || loadedUid !== ledgerUid) return;
    void saveDismissedRepeats(ledgerUid, dismissed);
  }, [ledgerUid, loadedUid, dismissed]);
}
