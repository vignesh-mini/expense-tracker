import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { TextField } from '@/components/TextField';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { selectCategoryOptions, selectIncomeOptions } from '@/features/categories/selectors';
import { CategoryGrid } from '@/features/expenses/components/CategoryGrid';
import {
  SET_ASIDE_CATEGORIES,
  TRANSFER_CATEGORY,
  type ExpenseCategory,
  type TransactionKind,
} from '@/features/expenses/types';
import { GoalPicker } from '@/features/goals/components/GoalPicker';
import { emiRuleFor } from '@/features/loans/emiRule';
import { selectLoanById } from '@/features/loans/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { openNotificationSettings, requestNotificationPermission } from '@/services/notifications';
import { colors, radius, spacing, typography } from '@/theme';
import { sanitizeAmountInput, todayISO } from '@/utils/format';
import { addRecurring, deleteRecurring, selectRecurringSaving, updateRecurring } from '../recurringSlice';
import { addDays, lastDueOnOrBefore } from '../schedule';
import { selectRecurringById } from '../selectors';
import {
  FREQUENCY_LABEL,
  RECURRENCE_FREQUENCIES,
  REMIND_OPTIONS,
  ruleFromPrefill,
  type RecurrenceFrequency,
  type RecurringInput,
  type RuleMode,
} from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditRecurring'>;

type FieldErrors = Partial<Record<'title' | 'amount' | 'account' | 'toAccount' | 'endDate', string>>;

const KIND_OPTIONS = [
  { key: 'expense', label: 'Expense' },
  { key: 'income', label: 'Income' },
  { key: 'transfer', label: 'Transfer' },
] as const;

const FREQUENCY_OPTIONS = RECURRENCE_FREQUENCIES.map((key) => ({ key, label: FREQUENCY_LABEL[key] }));

/**
 * The rule form: the same template fields as a transaction (kind, amount,
 * category, accounts) plus the schedule (frequency, start, optional end,
 * reminder lead time). It reuses the transaction form's pieces rather than
 * the whole screen, because a rule has no single date and no "today".
 */
export function AddEditRecurringScreen({ route, navigation }: Props) {
  const ruleId = route.params?.ruleId;
  const existing = useAppSelector((state) => (ruleId ? selectRecurringById(state, ruleId) : undefined));
  // Opened from a loan (lesson 19): the rule starts pre-filled as that loan's EMI.
  const loanId = existing?.loanId ?? route.params?.loanId ?? null;
  const loan = useAppSelector((state) => (loanId ? selectLoanById(state, loanId) : undefined));
  // Three ways to arrive: editing a rule, from a loan (EMI), or "Repeat this" on a transaction.
  const prefill = route.params?.prefill;
  const seed =
    existing ?? (loan ? emiRuleFor(loan, todayISO()) : prefill ? ruleFromPrefill(prefill, todayISO()) : undefined);
  const saving = useAppSelector(selectRecurringSaving);
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const incomeOptions = useAppSelector(selectIncomeOptions);
  const accounts = useAppSelector(selectAccounts);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const [kind, setKind] = useState<TransactionKind>(existing?.kind ?? 'expense');
  const [title, setTitle] = useState(seed?.title ?? '');
  const [amount, setAmount] = useState(seed ? String(seed.amount) : '');
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>(
    existing?.kind === 'expense' ? existing.category : 'bills',
  );
  const [incomeCategory, setIncomeCategory] = useState<ExpenseCategory>(
    existing?.kind === 'income' ? existing.category : 'salary',
  );
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.accountId : (accounts[0]?.id ?? null));
  const [toAccountId, setToAccountId] = useState<string | null>(existing?.toAccountId ?? null);
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(existing?.frequency ?? 'monthly');
  const [startDate, setStartDate] = useState(seed?.startDate ?? todayISO());
  const [hasEnd, setHasEnd] = useState(Boolean(seed?.endDate));
  const [endDate, setEndDate] = useState(seed?.endDate ?? addDays(todayISO(), 365));
  const [remindDaysBefore, setRemindDaysBefore] = useState(seed?.remindDaysBefore ?? 1);
  const [paused, setPaused] = useState(seed?.paused ?? false);
  // Lesson 21 addendum: "remind only" for payments whose date varies (a chit, a hand loan).
  const [mode, setMode] = useState<RuleMode>(seed?.mode ?? 'auto');
  const [note, setNote] = useState(seed?.note ?? '');
  // Lesson 21: every entry the rule creates carries this goal tag.
  const [goalId, setGoalId] = useState<string | null>(seed?.goalId ?? null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const isSetAside = (kind === 'expense' && SET_ASIDE_CATEGORIES.has(expenseCategory)) || kind === 'transfer';
  // The amount field, so the title's "Next" key lands in it instead of closing the keyboard.
  const amountRef = useRef<TextInputRef>(null);

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft(
    {
      kind,
      title,
      amount,
      expenseCategory,
      incomeCategory,
      accountId,
      toAccountId,
      frequency,
      startDate,
      hasEnd,
      endDate,
      remindDaysBefore,
      paused,
      mode,
      note,
      goalId,
    },
    'rule',
  );

  function validate(): RecurringInput | null {
    const next: FieldErrors = {};
    const parsedAmount = Number(amount);
    if (!title.trim()) next.title = 'Name the rule, e.g. Rent';
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0)
      next.amount = 'Enter an amount greater than 0';
    if (kind === 'transfer') {
      if (!accountId) next.account = 'Pick the account the money leaves';
      if (!toAccountId) next.toAccount = 'Pick the account the money enters';
      else if (accountId === toAccountId) next.toAccount = 'Choose two different accounts';
    }
    if (hasEnd && endDate < startDate) next.endDate = 'The end date is before the start date';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      kind,
      title: title.trim(),
      amount: Math.round(parsedAmount * 100) / 100,
      category: kind === 'expense' ? expenseCategory : kind === 'income' ? incomeCategory : TRANSFER_CATEGORY,
      note: note.trim(),
      accountId,
      toAccountId: kind === 'transfer' ? toAccountId : null,
      frequency,
      startDate,
      endDate: hasEnd ? endDate : null,
      remindDaysBefore,
      paused,
      mode,
      loanId,
      goalId: isSetAside ? goalId : null,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    // Audit H4: a reminder is an OS notification, and on Android 13+ showing one is a RUNTIME
    // permission the app has to ask for; until it does, every reminder it schedules is dropped
    // without a word. So ask here, the moment the user asks to be reminded (never at launch),
    // once per save. A paused rule has no reminders, so it does not ask. A refusal never blocks
    // the save: the rule still enters its transactions and Home still shows it.
    const remindersAllowed = input.paused || (await requestNotificationPermission());
    try {
      if (ruleId) {
        // "Paused (no entries)" has to stay true after resuming: mark every due date up to today as
        // handled, otherwise the processor would add all the skipped months in one burst.
        const resumed = existing?.paused && !input.paused;
        const skipTo = resumed ? lastDueOnOrBefore({ ...existing, ...input }, todayISO()) : null;
        const changes =
          skipTo && (!existing?.lastGeneratedDate || skipTo > existing.lastGeneratedDate)
            ? { ...input, lastGeneratedDate: skipTo }
            : input;
        await dispatch(updateRecurring({ id: ruleId, changes })).unwrap();
      } else await dispatch(addRecurring(input)).unwrap();
      releaseGuard(); // saved: this exit must not ask
      if (!remindersAllowed) {
        // Saved, but the phone will not show the reminder. `show` instead of `alert` so the second
        // button can jump straight to the phone's Settings; "Not now" (or tapping outside) just leaves.
        const choice = await dialog.show({
          title: 'Reminders are off',
          message:
            'Allow notifications for Kanaku Vazhaku in your phone settings, or this rule will only show on Home.',
          tone: 'warning',
          icon: 'notifications-off-outline',
          actions: [{ label: 'Not now', variant: 'ghost' }, { label: 'Open settings' }],
        });
        if (choice === 1) void openNotificationSettings();
      }
      // "That worked", quietly (lesson 32): the form closes and the toast confirms it over the list.
      toast.show({ title: 'Saved', detail: input.title });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!ruleId) return;
    const confirmed = await dialog.confirm({
      title: 'Delete this rule?',
      message: 'Transactions it already created stay in your history.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteRecurring(ruleId)).unwrap();
      releaseGuard();
      toast.show({ title: 'Deleted', detail: existing?.title, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not delete', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.centered}>
        <Segmented options={KIND_OPTIONS} value={kind} onChange={setKind} />
      </View>

      <TextField
        label="Title"
        labelIcon="pricetag-outline"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={kind === 'income' ? 'Salary' : kind === 'transfer' ? 'Monthly SIP' : 'Rent'}
        autoFocus={!ruleId}
        returnKeyType="next"
        // "submit" keeps the keyboard up; the default would dismiss it between the two fields.
        submitBehavior="submit"
        onSubmitEditing={() => amountRef.current?.focus()}
      />
      <TextField
        ref={amountRef}
        label="Amount (₹)"
        labelIcon="cash-outline"
        value={amount}
        onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
        error={errors.amount}
        keyboardType="decimal-pad"
        placeholder="0"
      />

      {kind === 'expense' ? (
        <CategoryGrid
          label="Category"
          options={categoryOptions}
          value={expenseCategory}
          onChange={setExpenseCategory}
        />
      ) : null}
      {kind === 'income' ? (
        <CategoryGrid label="Source" options={incomeOptions} value={incomeCategory} onChange={setIncomeCategory} />
      ) : null}

      <AccountPicker
        label={kind === 'income' ? 'Received into' : kind === 'transfer' ? 'From' : 'Paid from'}
        value={accountId}
        onChange={setAccountId}
        allowNone={kind !== 'transfer'}
        exclude={kind === 'transfer' ? toAccountId : undefined}
        showCards={kind !== 'income'}
        error={errors.account}
      />
      {kind === 'transfer' ? (
        <AccountPicker
          label="To"
          value={toAccountId}
          onChange={setToAccountId}
          allowNone={false}
          exclude={accountId}
          error={errors.toAccount}
        />
      ) : null}
      {isSetAside ? <GoalPicker value={goalId} onChange={setGoalId} /> : null}

      {/* ----- the schedule ----- */}
      <Text style={styles.label}>Repeats</Text>
      <View style={styles.centeredLeft}>
        <Segmented options={FREQUENCY_OPTIONS} value={frequency} onChange={setFrequency} />
      </View>

      <View style={styles.checkRow}>
        <Checkbox
          checked={mode === 'manual'}
          onChange={(on) => setMode(on ? 'manual' : 'auto')}
          label="Remind only: I enter it myself"
        />
      </View>
      <Text style={styles.hint}>
        {mode === 'manual'
          ? 'For payments whose date varies (a chit, a hand loan). Nothing is entered for you: the app reminds you, and Home shows an Add button until you enter it.'
          : 'The app enters the transaction for you on every due date.'}
      </Text>

      <DateField
        label={mode === 'manual' ? 'Due day (for the reminder)' : 'First due date'}
        value={startDate}
        onChange={setStartDate}
        allowFuture
      />
      <Text style={styles.hint}>
        {mode === 'manual'
          ? 'Only sets which day the reminder goes. No entries are created, past or future.'
          : 'The first entry is created on this date. A date in the past is backfilled: every due date up to today is added when you save.'}
      </Text>

      <View style={styles.checkRow}>
        <Checkbox checked={hasEnd} onChange={setHasEnd} label="Stops on a date" />
      </View>
      {hasEnd ? (
        <DateField label="Last due date" value={endDate} onChange={setEndDate} error={errors.endDate} allowFuture />
      ) : null}

      <Text style={styles.label}>Remind me</Text>
      <View style={styles.chips}>
        {REMIND_OPTIONS.map((days) => {
          const selected = days === remindDaysBefore;
          return (
            <Pressable
              key={days}
              onPress={() => setRemindDaysBefore(days)}
              style={[styles.chip, selected && styles.chipSelected]}
              // 36px chip + 4px slop each side = the 44px target (audit M17); the 8px gap keeps slops apart.
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {days === 0 ? 'On the day' : days === 1 ? '1 day before' : `${days} days before`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {ruleId ? (
        <View style={styles.checkRow}>
          <Checkbox checked={paused} onChange={setPaused} label="Paused (no entries, no reminders)" />
        </View>
      ) : null}

      <TextField
        labelIcon="document-text-outline"
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Added to every entry"
      />

      <View style={styles.footer}>
        <Button
          title={ruleId ? 'Save changes' : 'Add rule'}
          icon={ruleId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {ruleId ? (
          <View style={styles.extras}>
            <Button
              title="Delete"
              size="sm"
              variant="danger"
              icon="trash-outline"
              iconPosition="left"
              onPress={onDelete}
              disabled={saving}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', marginBottom: spacing.md },
  centeredLeft: { alignItems: 'flex-start', marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.md },
  checkRow: { marginBottom: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.hero, borderColor: colors.hero },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  chipTextSelected: { color: colors.white },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
