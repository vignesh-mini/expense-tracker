import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { fetchCustomCategories, selectCategoriesStatus } from './categoriesSlice';

/** Loads the user's custom categories once per session; mounted in AppTabs next to useBudgetAlerts. */
export function useCategoriesLoader(): void {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectCategoriesStatus);

  useEffect(() => {
    if (status === 'idle') dispatch(fetchCustomCategories());
  }, [status, dispatch]);
}
