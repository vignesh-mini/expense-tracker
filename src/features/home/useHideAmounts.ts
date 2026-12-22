/**
 * "Hide amounts" on Home (the eye on the balance card): a DEVICE-LOCAL
 * preference, like Remember me. It is about who can see this phone's screen,
 * not about the ledger, so it lives in AsyncStorage, not Firestore, and a
 * household member's phone keeps its own choice.
 *
 * Starts visible and switches to hidden once storage answers; the read takes
 * a few milliseconds, and showing nothing until then would flash a skeleton
 * on every launch for a preference most people never change.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

const KEY = 'home.hideAmounts';

/** What a hidden amount looks like: the rupee sign stays so the shape still reads as money. */
export const MASK = '₹ ••••••';

export function useHideAmounts(): { hidden: boolean; toggle: () => void } {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!cancelled && raw === '1') setHidden(true);
      })
      .catch(() => {}); // unreadable storage just means "show amounts"
    return () => {
      cancelled = true;
    };
  }, []);

  // The write happens in the event handler, next to the state change it records.
  const toggle = () => {
    const next = !hidden;
    setHidden(next);
    AsyncStorage.setItem(KEY, next ? '1' : '0').catch(() => {});
  };

  return { hidden, toggle };
}
