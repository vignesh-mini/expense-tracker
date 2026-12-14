import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchAccounts, selectAccountsStatus } from './accountsSlice';

/** Loads the user's accounts once per session; mounted in AppTabs next to the other loaders. */
export function useAccountsLoader(): void {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectAccountsStatus);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchAccounts());
  }, [status, dispatch]);
}
