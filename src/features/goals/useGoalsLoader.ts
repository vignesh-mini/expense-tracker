import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchGoals, selectGoalsStatus } from './goalsSlice';

/** Loads the user's goals once per session; mounted in AppTabs with the other loaders. */
export function useGoalsLoader(): void {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectGoalsStatus);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchGoals());
  }, [status, dispatch]);
}
