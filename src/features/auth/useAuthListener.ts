import { useEffect } from 'react';
import { useAppDispatch } from '@/app/hooks';
import { subscribeToAuthChanges } from './authService';
import { userChanged } from './authSlice';

/**
 * Bridges Firebase's push-style auth events into Redux.
 *
 * Mount it ONCE near the top of the tree (RootNavigator). On launch, Firebase
 * restores the persisted session from AsyncStorage and calls our listener,
 * which moves status from 'checking' to 'signedIn' or 'signedOut'.
 */
export function useAuthListener(): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      dispatch(userChanged(user));
    });
    // Cleanup runs on unmount: stop listening so we do not leak memory or
    // dispatch into a store the UI no longer cares about.
    return unsubscribe;
  }, [dispatch]);
}
