import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectAuthUser } from '@/features/auth/authSlice';
import { loadNotifications, saveNotifications } from './notificationsService';
import { notificationsLoaded, selectNotifications, selectNotificationsLoaded } from './notificationsSlice';

/**
 * Keeps the notification slice and AsyncStorage in step: load once per user,
 * then write back every time the items change. Two effects, one direction
 * each. Mounted in AppTabs with the other loaders.
 */
export function useNotificationsSync(): void {
  const dispatch = useAppDispatch();
  const uid = useAppSelector(selectAuthUser)?.uid;
  const items = useAppSelector(selectNotifications);
  const loaded = useAppSelector(selectNotificationsLoaded);

  // storage -> store, once
  useEffect(() => {
    if (!uid || loaded) return;
    let active = true;
    loadNotifications(uid).then((saved) => {
      if (active) dispatch(notificationsLoaded(saved));
    });
    return () => {
      active = false;
    };
  }, [uid, loaded, dispatch]);

  // store -> storage, on every change after the first load
  useEffect(() => {
    if (!uid || !loaded) return;
    void saveNotifications(uid, items);
  }, [uid, loaded, items]);
}
