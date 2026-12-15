import { useEffect } from 'react';
import { useAppDispatch } from '@/app/hooks';
import { isFirebaseConfigured } from '@/services/firebase';
import { signOutUser, subscribeToAuthChanges } from './authService';
import { userChanged } from './authSlice';
import { loadRememberMe } from './rememberMe';

/**
 * Bridges Firebase's push-style auth events into Redux.
 *
 * Mount it ONCE near the top of the tree (RootNavigator). On launch, Firebase
 * restores the persisted session from AsyncStorage and calls our listener,
 * which moves status from 'checking' to 'signedIn' or 'signedOut'.
 *
 * "Remember me" (lesson 06): if the user left the box unticked, the restored
 * session is signed out BEFORE we start listening. Order matters: subscribe
 * first and the app would flash open, then slam shut.
 */
export function useAuthListener(): void {
  const dispatch = useAppDispatch();

  useEffect(() => {
    // Lesson 28: with no config the subscribe call would throw inside this
    // async block, an unhandled rejection nobody sees. RootNavigator shows the
    // setup screen instead; there is nothing to listen to.
    if (!isFirebaseConfigured) return;

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      const { remember } = await loadRememberMe();
      if (!remember) await signOutUser().catch(() => undefined); // no session is fine
      if (cancelled) return;
      unsubscribe = subscribeToAuthChanges((user) => {
        dispatch(userChanged(user));
      });
    })();

    // Cleanup runs on unmount: stop listening so we do not leak memory or
    // dispatch into a store the UI no longer cares about.
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [dispatch]);
}
