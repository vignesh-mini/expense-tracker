/**
 * Unusual spending reaches the bell (lesson 47), the same way budget alerts do
 * (useBudgetAlerts, lesson 10): a SIDE EFFECT OF STATE that reacts to what is
 * NEW. The first full picture of a ledger is remembered silently, so opening
 * the app never replays old findings; after that, every finding whose key was
 * not there before raises one notification (a key per category per month, or
 * per entry). No dialog: this is a heads-up, not something to act on now.
 *
 * Mounted once in AppTabs.
 */
import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectCategoryMetaMap } from '@/features/categories/selectors';
import { selectExpensesStatus } from '@/features/expenses/expensesSlice';
import { selectLedgerUid } from '@/features/household/selectors';
import { notificationAdded } from '@/features/notifications/notificationsSlice';
import { useT } from '@/i18n';
import { sendLocalNotification } from '@/services/notifications';
import { todayISO } from '@/utils/format';
import { anomalyLine } from './anomalyText';
import { selectSpendingAnomalies } from './selectors';

export function useSpendingAlerts(): void {
  const t = useT();
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectExpensesStatus);
  const ledgerUid = useAppSelector(selectLedgerUid);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const anomalies = useAppSelector((state) => selectSpendingAnomalies(state, todayISO()));
  // useRef: what was already seen must not cause a render. Tagged with its ledger (audit M6).
  const seen = useRef<{ ledgerUid: string | null; keys: Set<string> } | null>(null);

  useEffect(() => {
    // `cached` is not the server's list yet (lesson 23): wait, or a sync would look like news.
    if (status !== 'succeeded') return;
    const keys = new Set(anomalies.map((anomaly) => anomaly.key));
    const previous = seen.current?.ledgerUid === ledgerUid ? seen.current.keys : null;
    // Keep what was seen before too: a finding that drops out and comes back is not news twice.
    seen.current = { ledgerUid, keys: previous ? new Set([...previous, ...keys]) : keys };
    if (!previous) return;

    const fresh = anomalies.filter((anomaly) => !previous.has(anomaly.key));
    if (fresh.length === 0) return;
    const title = t.anomalies.alertTitle;
    const body = fresh.map((anomaly) => anomalyLine(t, anomaly, metaMap)).join('\n');
    void sendLocalNotification(title, body);
    dispatch(notificationAdded({ title, body, tone: 'warning', icon: 'pulse-outline' }));
  }, [anomalies, status, ledgerUid, metaMap, t, dispatch]);
}
