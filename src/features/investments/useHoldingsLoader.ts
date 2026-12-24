import { useLiveData } from '@/app/useLiveData';
import { subscribeHoldings } from './investmentsService';
import { holdingsLive } from './investmentsSlice';

/** Keeps the holdings live for the ledger being viewed (lessons 23, 54); mounted in AppTabs. */
export function useHoldingsLoader(): void {
  useLiveData(subscribeHoldings, holdingsLive);
}
