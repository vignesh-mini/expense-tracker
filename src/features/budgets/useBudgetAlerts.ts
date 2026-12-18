/**
 * Budget alerts as a SIDE EFFECT OF STATE, not of user actions.
 *
 * We could fire the alert inside AddEditExpenseScreen after a save. But then
 * an expense edited elsewhere (another device, the Firestore console, a future
 * import feature) would never trigger it. Instead this hook watches the
 * DERIVED budget status and reacts whenever a cap is crossed, no matter why.
 *
 * It only alerts on TRANSITIONS (ok -> warning, warning -> over). Nagging the
 * user on every launch while they stay over budget would train them to ignore
 * the alert, so the first evaluation after data loads is remembered silently.
 *
 * Mounted once in AppTabs, so it lives exactly as long as the signed-in UI.
 */
import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useLiveData } from '@/app/useLiveData';
import { useDialog } from '@/components/dialog';
import { selectExpensesStatus } from '@/features/expenses/expensesSlice';
import { selectLedgerUid } from '@/features/household/selectors';
import { notificationAdded } from '@/features/notifications/notificationsSlice';
import { sendLocalNotification } from '@/services/notifications';
import { currentMonthKey, formatCurrency } from '@/utils/format';
import * as budgetService from './budgetService';
import { budgetLive, selectBudgetStatus } from './budgetSlice';
import { selectBudgetLines } from './selectors';
import type { BudgetKey, BudgetLine, BudgetStatus } from './types';

const SEVERITY: Record<BudgetStatus, number> = { ok: 0, warning: 1, over: 2 };

function describe(line: BudgetLine): string {
  return line.status === 'over'
    ? `${line.label}: ${formatCurrency(-line.remaining)} over your ${formatCurrency(line.limit)} cap`
    : `${line.label}: ${line.percent}% of your ${formatCurrency(line.limit)} cap used`;
}

export function useBudgetAlerts(): void {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const budgetStatus = useAppSelector(selectBudgetStatus);
  const expensesStatus = useAppSelector(selectExpensesStatus);
  const lines = useAppSelector((state) => selectBudgetLines(state, currentMonthKey()));
  const ledgerUid = useAppSelector(selectLedgerUid);

  // useRef, not useState: remembering the last statuses must NOT cause a re-render.
  // The picture is tagged with the ledger it came from (audit M6): after a ledger switch the
  // other household's caps and spending must not be read as an escalation of mine.
  const lastSeen = useRef<{ ledgerUid: string | null; statuses: Map<BudgetKey, BudgetStatus> } | null>(null);

  // Lesson 23: the budget document is watched live, so a cap edited on another phone alerts here too.
  useLiveData(budgetService.subscribeBudget, budgetLive);

  useEffect(() => {
    // Both halves of the comparison must be loaded, otherwise "spent 0 of cap"
    // would look like a recovery and the next real load like an escalation.
    if (budgetStatus !== 'succeeded' || expensesStatus !== 'succeeded') return;

    const current = new Map(lines.map((line) => [line.key, line.status]));
    // A picture from another ledger counts as no picture at all.
    const previous = lastSeen.current?.ledgerUid === ledgerUid ? lastSeen.current.statuses : null;
    lastSeen.current = { ledgerUid, statuses: current };
    if (!previous) return; // first full picture of this ledger: remember it, do not nag

    const escalated = lines.filter((line) => SEVERITY[line.status] > SEVERITY[previous.get(line.key) ?? 'ok']);
    if (escalated.length === 0) return;

    const over = escalated.some((line) => line.status === 'over');
    const title = over ? 'Over budget' : 'Approaching your budget';
    const body = escalated.map(describe).join('\n');

    // In-app, always works. `dialog` is a stable object (see DialogProvider),
    // so listing it as a dependency never re-runs this effect by itself.
    void dialog.alert(title, body, { tone: over ? 'danger' : 'warning', icon: 'wallet-outline' });
    void sendLocalNotification(title, body); // system tray, if permission was granted
    // The in-app tray (lesson 16): what the bell on Home shows, kept on this device.
    dispatch(notificationAdded({ title, body, tone: over ? 'danger' : 'warning', icon: 'wallet-outline' }));
  }, [lines, budgetStatus, expensesStatus, ledgerUid, dialog, dispatch]);
}
