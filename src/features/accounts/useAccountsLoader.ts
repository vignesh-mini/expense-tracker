import { useLiveData } from '@/app/useLiveData';
import { accountsLive } from './accountsSlice';
import { subscribeAccounts } from './accountsService';

/** Keeps the accounts list live for the signed-in user (lesson 23); mounted in AppTabs. */
export function useAccountsLoader(): void {
  useLiveData(subscribeAccounts, accountsLive);
}
