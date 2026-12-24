/**
 * Keeps the emergency target and AsyncStorage in step (lesson 50): load once,
 * then save whenever it changes. Two one-way effects, like useNotificationsSync.
 * Mounted in AppTabs.
 */
import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loadEmergencyTarget, saveEmergencyTarget } from './emergencyService';
import { emergencyTargetLoaded, selectEmergencyTarget, selectEmergencyTargetLoaded } from './emergencySlice';

export function useEmergencyTarget(): void {
  const dispatch = useAppDispatch();
  const target = useAppSelector(selectEmergencyTarget);
  const loaded = useAppSelector(selectEmergencyTargetLoaded);

  useEffect(() => {
    if (loaded) return;
    let cancelled = false;
    void loadEmergencyTarget().then((saved) => {
      if (!cancelled) dispatch(emergencyTargetLoaded(saved));
    });
    return () => {
      cancelled = true;
    };
  }, [loaded, dispatch]);

  useEffect(() => {
    if (loaded) void saveEmergencyTarget(target);
  }, [loaded, target]);
}
