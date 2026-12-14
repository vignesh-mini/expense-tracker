import { useLiveData } from '@/app/useLiveData';
import { subscribeGoals } from './goalsService';
import { goalsLive } from './goalsSlice';

/** Keeps the goals list live for the signed-in user (lesson 23); mounted in AppTabs. */
export function useGoalsLoader(): void {
  useLiveData(subscribeGoals, goalsLive);
}
