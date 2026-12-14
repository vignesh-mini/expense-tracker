import { useLiveData } from '@/app/useLiveData';
import { subscribeExpenses } from './expensesService';
import { expensesLive } from './expensesSlice';

/**
 * Keeps the transaction list live (lesson 23). Before this lesson three
 * screens each dispatched fetchExpenses() "if idle"; now one hook in AppTabs
 * subscribes once and every screen simply reads the slice.
 */
export function useExpensesLoader(): void {
  useLiveData(subscribeExpenses, expensesLive);
}
