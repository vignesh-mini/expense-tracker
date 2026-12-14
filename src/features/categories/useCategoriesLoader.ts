import { useLiveData } from '@/app/useLiveData';
import { subscribeCustomCategories } from './categoriesService';
import { categoriesLive } from './categoriesSlice';

/** Keeps the custom categories document live for the signed-in user (lesson 23); mounted in AppTabs. */
export function useCategoriesLoader(): void {
  useLiveData(subscribeCustomCategories, categoriesLive);
}
