import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchLoans, selectLoansStatus } from './loansSlice';

/** Loads the user's loans once per session; mounted in AppTabs with the other loaders. */
export function useLoansLoader(): void {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectLoansStatus);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchLoans());
  }, [status, dispatch]);
}
