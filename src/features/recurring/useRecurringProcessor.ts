/**
 * Turns due rules into transactions and reminders, as a SIDE EFFECT OF STATE
 * (the same idea as useBudgetAlerts, lesson 10). Whenever rules or
 * transactions change, a pure planner says what is due; if anything is, one
 * thunk does it. After the thunk the rules' bookkeeping has advanced, the
 * plan is empty, and the effect goes quiet.
 *
 * Also keeps the OS reminders in step: every time the rules change, all
 * scheduled notifications are cancelled and the next reminder for each
 * active rule is scheduled again. Idempotent, so no ids to track. Lesson 41's
 * card bill reminders ride in the same loop: a separate effect would have its
 * reminders wiped by this one's cancel-all.
 *
 * Mounted once in AppTabs.
 */
import { useEffect, useMemo, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useLiveData } from '@/app/useLiveData';
import { selectExpensesStatus } from '@/features/expenses/expensesSlice';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { cardReminders } from '@/features/accounts/cardCycle';
import { selectCardCycles } from '@/features/accounts/selectors';
import { currentStrings } from '@/i18n';
import { nextReviewDay } from '@/features/review/monthReview';
import { selectTaxSummary } from '@/features/tax/selectors';
import { financialYear, taxReminder } from '@/features/tax/tax';
import { cancelAllReminders, scheduleReminder } from '@/services/notifications';
import { formatCurrency, formatDateShort, formatMonth, todayISO } from '@/utils/format';
import * as recurringService from './recurringService';
import {
  processRecurring,
  recurringLive,
  selectRecurringProcessing,
  selectRecurringRules,
  selectRecurringStatus,
} from './recurringSlice';
import { addDays, nextDueOnOrAfter, planProcessing } from './schedule';

/** Local time at which a scheduled reminder fires. */
const REMINDER_HOUR = 9;

export function useRecurringProcessor(): void {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectRecurringStatus);
  const expensesStatus = useAppSelector(selectExpensesStatus);
  const processing = useAppSelector(selectRecurringProcessing);
  const rules = useAppSelector(selectRecurringRules);
  const transactions = useAppSelector(selectAllTransactions);

  // A failed run must not retry on every render: remember what was attempted.
  const attempted = useRef<string | null>(null);

  // Lesson 23: the rules arrive live; the plan below recomputes on every snapshot.
  useLiveData(recurringService.subscribeRules, recurringLive);

  const today = todayISO();
  const plan = useMemo(() => planProcessing(rules, transactions, today), [rules, transactions, today]);
  // Lesson 41: what the unpaid card bills want, as a STRING so a transaction that does not change
  // any bill (most of them) does not cancel and reschedule every reminder.
  const cards = useAppSelector((state) => selectCardCycles(state, today));
  const hasEntries = transactions.length > 0;
  // Lesson 48: "80C before 31 March" on 1 March while 80C has room, as a string for the same reason as cardKey.
  const taxSummary = useAppSelector((state) => selectTaxSummary(state, financialYear(today).start, today));
  const taxKey = useMemo(() => JSON.stringify(taxReminder(taxSummary, today)), [taxSummary, today]);
  const cardKey = useMemo(() => JSON.stringify(cardReminders(cards, today)), [cards, today]);

  useEffect(() => {
    if (status !== 'succeeded' || expensesStatus !== 'succeeded' || processing) return;
    if (plan.creations.length === 0 && plan.reminders.length === 0) return;

    const signature = JSON.stringify([
      plan.creations.map((c) => `${c.rule.id}|${c.dueDate}`),
      plan.reminders.map((r) => `${r.rule.id}|${r.dueDate}`),
    ]);
    if (attempted.current === signature) return;
    attempted.current = signature;

    dispatch(processRecurring(plan));
  }, [plan, status, expensesStatus, processing, dispatch]);

  // OS reminders for rules the user may not open the app for.
  useEffect(() => {
    if (status !== 'succeeded') return;
    let cancelled = false;
    (async () => {
      await cancelAllReminders();
      if (cancelled) return;
      for (const rule of rules) {
        if (rule.paused) continue;
        const due = nextDueOnOrAfter(rule, addDays(today, 1)); // the next one after today
        if (!due) continue;
        const remindOn = addDays(due, -rule.remindDaysBefore);
        const at = new Date(`${remindOn}T${String(REMINDER_HOUR).padStart(2, '0')}:00:00`);
        if (at.getTime() <= Date.now()) continue;
        await scheduleReminder(
          `${rule.title} due ${rule.remindDaysBefore === 0 ? 'today' : `on ${formatDateShort(due)}`}`,
          rule.mode === 'manual'
            ? `${formatCurrency(rule.amount)} · enter it when you pay`
            : formatCurrency(rule.amount),
          at,
        );
        // Audit H9: the rules can change while this loop is still awaiting. The newer run's
        // cancel-all may land between two schedules here, so a stale check before the loop is
        // not enough; after EVERY await, ask again whether this run is still the current one.
        if (cancelled) return;
      }
      // Card bills (lesson 41). Words read at call time: this runs outside React's render.
      const t = currentStrings();
      for (const card of JSON.parse(cardKey) as ReturnType<typeof cardReminders>) {
        const at = new Date(`${card.remindOn}T${String(REMINDER_HOUR).padStart(2, '0')}:00:00`);
        if (at.getTime() <= Date.now()) continue;
        await scheduleReminder(
          card.remindOn === card.dueDate ? t.cards.reminderToday(card.name) : t.cards.reminderTitle(card.name),
          t.cards.reminderBody(formatCurrency(card.remaining), formatDateShort(card.dueDate)),
          at,
        );
        if (cancelled) return;
      }
      // Lesson 42: "your December review is ready" on the 1st, once the ledger has anything to review.
      if (hasEntries) {
        const reviewDay = nextReviewDay(today);
        await scheduleReminder(
          t.review.reminderTitle(formatMonth(today.slice(0, 7))),
          t.review.reminderBody,
          new Date(`${reviewDay}T${String(REMINDER_HOUR).padStart(2, '0')}:00:00`),
        );
        if (cancelled) return;
      }
      const tax = JSON.parse(taxKey) as ReturnType<typeof taxReminder>;
      if (tax) {
        await scheduleReminder(
          t.tax.reminderTitle,
          t.tax.reminderBody(formatCurrency(tax.room)),
          new Date(`${tax.date}T${String(REMINDER_HOUR).padStart(2, '0')}:00:00`),
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [rules, status, today, cardKey, hasEntries, taxKey]);
}
