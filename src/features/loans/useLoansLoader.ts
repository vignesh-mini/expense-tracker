import { useLiveData } from '@/app/useLiveData';
import { loansLive } from './loansSlice';
import { subscribeLoans } from './loansService';

/** Keeps the loans list live for the signed-in user (lesson 23); mounted in AppTabs. */
export function useLoansLoader(): void {
  useLiveData(subscribeLoans, loansLive);
}
