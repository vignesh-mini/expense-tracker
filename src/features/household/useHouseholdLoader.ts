/**
 * Mounted in AppTabs (lesson 25). Keeps the user's own household document
 * and their memberships live, publishes their profile so others can invite
 * them, and remembers which ledger they were looking at.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { ledgerSwitched } from '@/app/ledgerActions';
import { useLiveData } from '@/app/useLiveData';
import { selectAuthUser } from '@/features/auth/authSlice';
import * as householdService from './householdService';
import { householdLive, membershipsLive, selectActiveLedgerUid } from './householdSlice';

const storageKey = (uid: string) => `kanaku:ledger:${uid}`;

export function useHouseholdLoader(): void {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const uid = user?.uid ?? null;
  const active = useAppSelector(selectActiveLedgerUid);

  // Both documents belong to the USER, not to the ledger being viewed.
  useLiveData(householdService.subscribeHousehold, householdLive, 'user');
  useLiveData(householdService.subscribeMemberships, membershipsLive, 'user');

  useEffect(() => {
    if (user) householdService.publishEmailIndex(user).catch(() => undefined); // best effort; only once verified (lesson 30)
  }, [user]);

  // Restore the last ledger choice for this user, once per sign-in.
  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    AsyncStorage.getItem(storageKey(uid))
      .then((stored) => {
        if (!cancelled && stored) dispatch(ledgerSwitched(stored));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [uid, dispatch]);

  // Remember the choice; null means "my own", which is the default and needs no entry.
  useEffect(() => {
    if (!uid) return;
    const write = active ? AsyncStorage.setItem(storageKey(uid), active) : AsyncStorage.removeItem(storageKey(uid));
    write.catch(() => undefined);
  }, [uid, active]);
}
