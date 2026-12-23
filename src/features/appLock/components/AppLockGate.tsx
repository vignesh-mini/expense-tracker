import { useEffect, useRef, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectAuthUser } from '@/features/auth/authSlice';
import { isPrompting } from '@/services/biometrics';
import { appLocked, selectAppLockEnabled, selectAppLocked } from '../appLockSlice';
import { shouldLockOnReturn } from '../lockPolicy';
import { LockScreen } from './LockScreen';

/**
 * Wraps the whole app (App.tsx) and decides when the lock screen covers it
 * (lesson 36).
 *
 * React Native's `AppState` says when the app goes to the 'background' and
 * comes back 'active'. The gate remembers WHEN it left, in a ref (it is only
 * read inside the listener, never during render), and on return asks the pure
 * `shouldLockOnReturn` whether the absence was long enough.
 *
 * The cover shows only for a signed-in user: on the Login screen there is
 * nothing to hide, and the password is a stronger check anyway.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(selectAppLockEnabled);
  const locked = useAppSelector(selectAppLocked);
  const user = useAppSelector(selectAuthUser);
  const backgroundedAt = useRef<number | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') {
        // The phone's own PIN screen can background the app mid-unlock; that is not leaving.
        if (!isPrompting()) backgroundedAt.current = Date.now();
      } else if (next === 'active') {
        if (shouldLockOnReturn({ enabled, backgroundedAt: backgroundedAt.current, now: Date.now() })) {
          dispatch(appLocked());
        }
        backgroundedAt.current = null;
      }
    });
    return () => subscription.remove();
  }, [enabled, dispatch]);

  return (
    <View style={styles.fill}>
      {children}
      {locked && user ? <LockScreen /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
