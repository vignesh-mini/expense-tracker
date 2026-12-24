/**
 * Keeps the app in step with the phone's bank SMS (lesson 40, phase B).
 * Mounted once, in AppTabs (signed in, a ledger loaded).
 *
 *   - reads the "Read bank SMS" switch from the phone at start
 *   - hands the notification its words whenever the language changes
 *   - every time the app comes to the front: catch up on the inbox, refresh
 *     the waiting list, and drop what is not a payment or is already entered
 *   - a tapped notification opens the Add form PREFILLED for that SMS (or the
 *     Bank SMS screen when it cannot be read as an entry)
 *
 * The store is read with `store.getState()` inside the async steps, not with
 * selectors in render: the values are needed at the moment the SMS arrives,
 * and re-running the effect on every transaction change would re-read the inbox.
 */
import { useNavigation } from '@react-navigation/native';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'react-redux';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { useT } from '@/i18n';
import {
  configureSmsTexts,
  consumeSmsOpenRequest,
  dismissSms,
  isSmsReadingOn,
  loadSmsInbox,
  onSmsOpened,
  smsReaderAvailable,
} from '@/services/smsReader';
import { todayISO } from '@/utils/format';
import { selectSmsContext } from './selectors';
import { selectSmsReadingOn, smsInboxLoaded, smsReadingSet } from './smsInboxSlice';
import { buildSmsRows, planInbox } from './smsRows';

export function useBankSms(): void {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const navigation = useNavigation();
  const t = useT();
  const on = useAppSelector(selectSmsReadingOn);

  // The switch lives on the phone (the receiver must see it with the app closed); mirror it once.
  useEffect(() => {
    if (smsReaderAvailable) dispatch(smsReadingSet(isSmsReadingOn()));
  }, [dispatch]);

  // The notification is posted by Kotlin with the app closed, so it is given its words in advance.
  useEffect(() => {
    if (on) configureSmsTexts(t.sms.notification);
  }, [on, t]);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;

    const refresh = async () => {
      const items = await loadSmsInbox();
      if (cancelled) return null;
      const { keep, drop } = planInbox(items, selectAllTransactions(store.getState()));
      drop.forEach((item) => dismissSms(item.id));
      dispatch(smsInboxLoaded(keep));
      return keep;
    };

    const open = async (id: string) => {
      const items = await refresh();
      if (cancelled || !items) return;
      const item = items.find((candidate) => candidate.id === id);
      const [row] = item ? buildSmsRows([item], selectSmsContext(store.getState()), todayISO()) : [];
      if (row?.kind === 'entry' && !row.sameId) {
        navigation.navigate('AddEditExpense', { sms: row.draft, smsId: id });
      } else {
        navigation.navigate('SmsImport');
      }
    };

    const check = () => {
      const id = consumeSmsOpenRequest();
      if (id) void open(id);
      else void refresh();
    };

    check();
    const appState = AppState.addEventListener('change', (next) => {
      if (next === 'active') check();
    });
    const unsubscribe = onSmsOpened((id) => void open(id));
    return () => {
      cancelled = true;
      appState.remove();
      unsubscribe();
    };
  }, [on, dispatch, store, navigation]);
}
