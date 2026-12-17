import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { TextField } from '@/components/TextField';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { NewCategoryPanel } from '@/features/categories/components/NewCategoryPanel';
import { GoalPicker } from '@/features/goals/components/GoalPicker';
import { INCOME_OPTIONS, selectCategoryOptions } from '@/features/categories/selectors';
import { selectLoanById } from '@/features/loans/selectors';
import type { Loan } from '@/features/loans/types';
import { selectRecurringById } from '@/features/recurring/selectors';
import type { RecurringRule } from '@/features/recurring/types';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currencySymbol, daysAgoISO, isValidISODate, sanitizeAmountInput, todayISO } from '@/utils/format';
import { CategoryGrid } from '../components/CategoryGrid';
import { addExpense, deleteExpense, selectExpensesMutating, updateExpense } from '../expensesSlice';
import { selectExpenseById } from '../selectors';
import {
  SET_ASIDE_CATEGORIES,
  TRANSFER_CATEGORY,
  type ExpenseCategory,
  type Transaction,
  type TransactionInput,
  type TransactionKind,
} from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

type FieldErrors = Partial<Record<'title' | 'amount' | 'date' | 'account' | 'toAccount', string>>;

const KIND_OPTIONS = [
  { key: 'expense', label: 'Expense', icon: 'wallet-outline' },
  { key: 'income', label: 'Income', icon: 'trending-up-outline' },
  { key: 'transfer', label: 'Transfer', icon: 'swap-horizontal-outline' },
] as const;

/** Every string that differs between the three kinds, in one table instead of scattered ternaries. */
/** Starting values for a loan payment (lesson 19): the EMI, into the loan's account, filed as debt. */
function paymentSeed(loan: Loan) {
  const owed = loan.direction === 'owed';
  return {
    kind: owed ? 'expense' : 'income',
    title: `${owed ? 'EMI' : 'Repayment'}: ${loan.title}`,
    amount: loan.emi ?? 0,
    category: owed ? 'loan' : 'loan_repaid',
    accountId: loan.accountId,
    toAccountId: null,
    date: todayISO(),
    note: '',
    goalId: null,
  } as const satisfies Partial<Transaction>;
}

/** Starting values for a remind-only rule's entry (lesson 21): the template, dated today. */
function ruleSeed(rule: RecurringRule) {
  return {
    kind: rule.kind,
    title: rule.title,
    amount: rule.amount,
    category: rule.category,
    accountId: rule.accountId,
    toAccountId: rule.toAccountId,
    date: todayISO(),
    note: rule.note,
    goalId: rule.goalId,
  } as const satisfies Partial<Transaction>;
}

const COPY: Record<
  TransactionKind,
  { title: string; amountLabel: string; titlePlaceholder: string; accountLabel: string; save: string }
> = {
  expense: {
    title: 'Add expense',
    amountLabel: 'Amount',
    titlePlaceholder: 'Lunch with team',
    accountLabel: 'Paid from',
    save: 'Add expense',
  },
  income: {
    title: 'Add income',
    amountLabel: 'Amount received',
    titlePlaceholder: 'November salary',
    accountLabel: 'Received into',
    save: 'Add income',
  },
  transfer: {
    title: 'Add transfer',
    amountLabel: 'Amount moved',
    titlePlaceholder: 'ATM withdrawal (optional)',
    accountLabel: 'From',
    save: 'Add transfer',
  },
};

/**
 * One screen for every kind of transaction (lesson 15). The kind switch at the
 * top changes which fields show: expenses pick a spending category, income
 * picks a source, a transfer picks two accounts. Everything else (amount,
 * date, note, save/delete) is shared, which is the point of one record type.
 *
 * If the route carries an `expenseId`, the form pre-fills from Redux and
 * saves with updateExpense; otherwise it starts empty and uses addExpense.
 * (The thunks kept their historical names; they handle any kind.)
 *
 * Form layout follows how people actually log money: the AMOUNT is the one
 * thing they always know, so it comes first and big, with the keyboard
 * already open. Everything else is a tap rather than typing.
 */
export function AddEditExpenseScreen({ route, navigation }: Props) {
  const expenseId = route.params?.expenseId;
  const existing = useAppSelector((state) => (expenseId ? selectExpenseById(state, expenseId) : undefined));
  const mutating = useAppSelector(selectExpensesMutating);
  // A payment towards a loan: opened from the loan screen, or an existing payment being edited.
  const loanId = expenseId ? (existing?.loanId ?? null) : (route.params?.loanId ?? null);
  const loan = useAppSelector((state) => (loanId ? selectLoanById(state, loanId) : undefined));
  // The entry of a remind-only rule (lesson 21): opened from Home's Upcoming card.
  const ruleId = expenseId ? null : (route.params?.ruleId ?? null);
  const rule = useAppSelector((state) => (ruleId ? selectRecurringById(state, ruleId) : undefined));
  const seed = existing ?? (loan ? paymentSeed(loan) : rule ? ruleSeed(rule) : undefined);
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const accounts = useAppSelector(selectAccounts);
  const dispatch = useAppDispatch();
  const dialog = useDialog();

  const [kind, setKind] = useState<TransactionKind>(seed?.kind ?? route.params?.kind ?? 'expense');
  // Keep inputs as strings while typing; convert to numbers only on submit.
  const [title, setTitle] = useState(seed?.title ?? '');
  const [amount, setAmount] = useState(seed && seed.amount > 0 ? String(seed.amount) : '');
  // One category state per kind, so switching Expense -> Income -> Expense keeps the choice.
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>(
    seed?.kind === 'expense' ? seed.category : 'food',
  );
  const [incomeCategory, setIncomeCategory] = useState<ExpenseCategory>(
    seed?.kind === 'income' ? seed.category : 'salary',
  );
  // A new transaction defaults to the first account so most entries need no extra tap.
  const [accountId, setAccountId] = useState<string | null>(
    existing ? existing.accountId : (seed?.accountId ?? accounts[0]?.id ?? null),
  );
  const [toAccountId, setToAccountId] = useState<string | null>(existing?.toAccountId ?? null);
  const [date, setDate] = useState(seed && isValidISODate(seed.date) ? seed.date : todayISO());
  const [note, setNote] = useState(seed?.note ?? '');
  // Lesson 21: which goal this money is for; only meaningful for set-aside entries and transfers.
  const [goalId, setGoalId] = useState<string | null>(seed?.goalId ?? null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const copy = COPY[kind];
  const isSetAside = (kind === 'expense' && SET_ASIDE_CATEGORIES.has(expenseCategory)) || kind === 'transfer';

  // The header title follows the kind; useLayoutEffect sets it before paint.
  useLayoutEffect(() => {
    navigation.setOptions({ title: expenseId ? `Edit ${kind}` : copy.title });
  }, [navigation, expenseId, kind, copy.title]);

  /** Returns a clean TransactionInput, or null (and sets field errors) if invalid. */
  function validate(): TransactionInput | null {
    const next: FieldErrors = {};
    const parsedAmount = Number(amount);

    if (kind !== 'transfer' && !title.trim()) {
      next.title = kind === 'income' ? 'What is this income?' : 'Give this expense a name';
    }
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      next.amount = 'Enter an amount greater than 0';
    }
    // The picker only produces valid dates, but validation at the boundary
    // is cheap insurance against a bad value sneaking in from elsewhere.
    if (!isValidISODate(date)) next.date = 'Pick a valid date';
    if (kind === 'transfer') {
      if (!accountId) next.account = 'Pick the account the money leaves';
      if (!toAccountId) next.toAccount = 'Pick the account the money enters';
      else if (accountId === toAccountId) next.toAccount = 'Choose two different accounts';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      kind,
      title: kind === 'transfer' && !title.trim() ? 'Transfer' : title.trim(),
      amount: Math.round(parsedAmount * 100) / 100, // avoid 0.1 + 0.2 style float noise
      category: kind === 'expense' ? expenseCategory : kind === 'income' ? incomeCategory : TRANSFER_CATEGORY,
      date,
      note: note.trim(),
      accountId,
      toAccountId: kind === 'transfer' ? toAccountId : null,
      // Editing keeps the link to the rule that made it; a hand-typed entry has none.
      recurringId: existing?.recurringId ?? rule?.id ?? null,
      loanId: existing?.loanId ?? loan?.id ?? rule?.loanId ?? null,
      // The tag only makes sense on money set aside; switching to a plain expense drops it.
      goalId: isSetAside ? goalId : null,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;

    try {
      // .unwrap() turns the thunk result into a normal promise: it resolves
      // with the payload on success and THROWS the rejectValue on failure,
      // so we can use ordinary try/catch here.
      if (expenseId) {
        await dispatch(updateExpense({ id: expenseId, changes: input })).unwrap();
      } else {
        await dispatch(addExpense(input)).unwrap();
      }
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!expenseId) return;
    // confirm() resolves with a boolean, so "are you sure?" reads as plain
    // sequential code instead of a callback buried in a button config.
    const confirmed = await dialog.confirm({
      title: `Delete this ${kind}?`,
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteExpense(expenseId)).unwrap();
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not delete', String(error), { tone: 'danger' });
    }
  }

  return (
    // The stack header protects the top; we only need the bottom edge.
    <Screen scroll edges={['bottom']}>
      <View style={styles.kindRow}>
        <Segmented options={KIND_OPTIONS} value={kind} onChange={setKind} />
      </View>
      {loan ? (
        <Text style={styles.loanNote}>
          Payment towards {loan.title}
          {loan.party ? ` (${loan.party})` : ''}
        </Text>
      ) : null}
      {rule ? <Text style={styles.loanNote}>Entry for “{rule.title}” · pick the day you actually paid</Text> : null}

      {/* ----- Amount: the hero field ----- */}
      <PrimaryGradient style={[styles.amountCard, errors.amount ? styles.amountCardError : null]}>
        <View style={styles.blob} pointerEvents="none" />
        {/* A big translucent wallet at the right, the "premium finance" flourish. */}
        <Ionicons name="wallet" size={110} color={colors.whiteSoft} style={styles.amountArt} />
        <Text style={styles.amountLabel}>{copy.amountLabel}</Text>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>{currencySymbol()}</Text>
          <TextInput
            value={amount}
            onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.onPrimaryMuted}
            style={styles.amountInput}
            autoFocus={!expenseId}
            selectTextOnFocus
            accessibilityLabel={copy.amountLabel}
          />
        </View>
        {errors.amount ? <Text style={styles.amountError}>{errors.amount}</Text> : null}
      </PrimaryGradient>

      <TextField
        label={kind === 'transfer' ? 'Note on the transfer' : 'Title'}
        labelIcon="pricetag-outline"
        leftIcon="pencil-outline"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={copy.titlePlaceholder}
        returnKeyType="done"
      />

      {/* ----- Category: a grid of tiles, one tap each (expenses and income only) ----- */}
      {kind === 'expense' ? (
        <>
          <CategoryGrid
            label="Category"
            options={categoryOptions}
            value={expenseCategory}
            onChange={setExpenseCategory}
          />
          {/* "Other" doubles as the door to custom categories: name one and it is
              created, saved and selected in one step (lesson 13). */}
          {expenseCategory === 'other' ? <NewCategoryPanel onCreated={setExpenseCategory} /> : null}
        </>
      ) : null}
      {kind === 'income' ? (
        <CategoryGrid label="Source" options={INCOME_OPTIONS} value={incomeCategory} onChange={setIncomeCategory} />
      ) : null}

      {/* ----- Accounts: where the money moved (lesson 15) ----- */}
      <AccountPicker
        label={copy.accountLabel}
        value={accountId}
        onChange={setAccountId}
        allowNone={kind !== 'transfer'}
        exclude={kind === 'transfer' ? toAccountId : undefined}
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
      {/* Lesson 21: savings, investments and transfers can count towards a goal. */}
      {isSetAside ? <GoalPicker value={goalId} onChange={setGoalId} /> : null}

      {/* ----- Date: native picker + two shortcuts ----- */}
      <DateField label="Date" value={date} onChange={setDate} error={errors.date} />
      <View style={styles.quickDates}>
        <QuickDate label="Today" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <QuickDate label="Yesterday" selected={date === daysAgoISO(1)} onPress={() => setDate(daysAgoISO(1))} />
      </View>

      <TextField
        label="Note (optional)"
        labelIcon="document-text-outline"
        maxLength={200}
        showCount
        value={note}
        onChangeText={setNote}
        placeholder="Anything worth remembering"
        multiline
        style={styles.noteInput}
      />

      {/* marginTop: 'auto' pushes the buttons to the bottom on tall screens
          and lets them scroll naturally on short ones. */}
      <View style={styles.footer}>
        <Button
          title={expenseId ? 'Save changes' : copy.save}
          icon={expenseId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={mutating}
        />
        {/* A new expense only: one date and account, many lines. */}
        {!expenseId && kind === 'expense' ? (
          <Button
            title="Add several for one day"
            variant="ghost"
            icon="layers-outline"
            iconPosition="left"
            onPress={() => navigation.replace('AddMultipleExpenses')}
          />
        ) : null}
        {/* Hands the template half to the rule form (lesson 18); the schedule is chosen there. */}
        <Button
          title="Repeat this monthly"
          variant="ghost"
          icon="repeat-outline"
          iconPosition="left"
          onPress={() =>
            navigation.navigate('AddEditRecurring', {
              prefill: {
                kind,
                title: title.trim(),
                amount: Number(amount) || 0,
                category: kind === 'expense' ? expenseCategory : kind === 'income' ? incomeCategory : TRANSFER_CATEGORY,
                accountId,
                toAccountId: kind === 'transfer' ? toAccountId : null,
                note: note.trim(),
                goalId: isSetAside ? goalId : null,
              },
            })
          }
        />
        {expenseId ? <Button title="Delete" variant="danger" onPress={onDelete} disabled={mutating} /> : null}
      </View>
    </Screen>
  );
}

function QuickDate({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.quickDate, selected && styles.quickDateSelected]}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      {selected ? (
        <Gradient style={styles.quickDateFill}>
          <Text style={[styles.quickDateText, styles.quickDateTextSelected]}>{label}</Text>
        </Gradient>
      ) : (
        <Text style={[styles.quickDateText, styles.quickDateFill]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  kindRow: { alignItems: 'center', marginBottom: spacing.md },
  loanNote: {
    textAlign: 'center',
    color: colors.primaryLight,
    fontSize: typography.small,
    fontWeight: '600',
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  amountCard: {
    alignItems: 'flex-start',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadow.glow,
  },
  amountCardError: { borderColor: colors.danger },
  blob: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: radius.full,
    top: -70,
    right: -40,
    backgroundColor: colors.whiteFaint,
  },
  amountLabel: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.onPrimaryMuted,
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  amountArt: { position: 'absolute', right: spacing.md, top: spacing.sm, transform: [{ rotate: '-12deg' }] },
  currency: { fontSize: 28, fontWeight: '600', color: colors.onPrimaryMuted },
  amountInput: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.white,
    minWidth: 100,
    textAlign: 'left',
    padding: 0, // Android adds its own padding; keep the number flush
  },
  amountError: { color: colors.white, fontSize: typography.small, marginTop: spacing.xs },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.lg },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11, fontWeight: '500', color: colors.textMuted, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.text, fontWeight: '800' },
  quickDates: { flexDirection: 'row', gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.md },
  quickDate: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  quickDateSelected: { borderColor: colors.hero },
  quickDateFill: { paddingVertical: spacing.xs + 1, paddingHorizontal: spacing.md },
  quickDateText: { color: colors.textMuted, fontSize: typography.small, fontWeight: '600' },
  quickDateTextSelected: { color: colors.white, fontWeight: '700' },
  noteInput: { minHeight: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
});
