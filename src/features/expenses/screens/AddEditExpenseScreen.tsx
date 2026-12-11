import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { NewCategoryPanel } from '@/features/categories/components/NewCategoryPanel';
import { selectCategoryOptions } from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currencySymbol, daysAgoISO, isValidISODate, sanitizeAmountInput, todayISO } from '@/utils/format';
import { addExpense, deleteExpense, selectExpensesMutating, updateExpense } from '../expensesSlice';
import { selectExpenseById } from '../selectors';
import type { ExpenseCategory, ExpenseInput } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

type FieldErrors = Partial<Record<'title' | 'amount' | 'date', string>>;

/**
 * One screen handles both "add" and "edit": if the route carries an
 * `expenseId`, we pre-fill the form from Redux and save with updateExpense;
 * otherwise we start empty and save with addExpense.
 *
 * Form layout follows how people actually log an expense: the AMOUNT is the
 * one thing they always know, so it comes first and big, with the keyboard
 * already open. Everything else is a tap (category tiles, date picker, quick
 * dates) rather than typing.
 */
export function AddEditExpenseScreen({ route, navigation }: Props) {
  const expenseId = route.params?.expenseId;
  const existing = useAppSelector((state) => (expenseId ? selectExpenseById(state, expenseId) : undefined));
  const mutating = useAppSelector(selectExpensesMutating);
  // Built-ins + the user's own categories, "Other" last (lesson 13).
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const dispatch = useAppDispatch();
  const dialog = useDialog();

  // Keep inputs as strings while typing; convert to numbers only on submit.
  const [title, setTitle] = useState(existing?.title ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory>(existing?.category ?? 'food');
  const [date, setDate] = useState(existing && isValidISODate(existing.date) ? existing.date : todayISO());
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});

  /** Returns a clean ExpenseInput, or null (and sets field errors) if invalid. */
  function validate(): ExpenseInput | null {
    const next: FieldErrors = {};
    const parsedAmount = Number(amount);

    if (!title.trim()) next.title = 'Give this expense a name';
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      next.amount = 'Enter an amount greater than 0';
    }
    // The picker only produces valid dates, but validation at the boundary
    // is cheap insurance against a bad value sneaking in from elsewhere.
    if (!isValidISODate(date)) next.date = 'Pick a valid date';

    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      title: title.trim(),
      amount: Math.round(parsedAmount * 100) / 100, // avoid 0.1 + 0.2 style float noise
      category,
      date,
      note: note.trim(),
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
      title: 'Delete expense?',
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
      {/* ----- Amount: the hero field ----- */}
      <PrimaryGradient style={[styles.amountCard, errors.amount ? styles.amountCardError : null]}>
        <Text style={styles.amountLabel}>Amount</Text>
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
            accessibilityLabel="Amount"
          />
        </View>
        {errors.amount ? <Text style={styles.amountError}>{errors.amount}</Text> : null}
      </PrimaryGradient>

      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder="Lunch with team"
        returnKeyType="done"
      />

      {/* ----- Category: a grid of tiles, one tap each ----- */}
      <Text style={styles.label}>Category</Text>
      <View style={styles.grid}>
        {categoryOptions.map(({ id, meta }) => {
          const selected = id === category;
          return (
            <Pressable
              key={id}
              onPress={() => setCategory(id)}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
            >
              {/* Raised tile at rest, gradient tile when selected (the Figma icon style) */}
              <IconTile icon={meta.icon} active={selected} color={meta.color} size={50} iconSize={24} />
              <Text
                style={[styles.tileLabel, selected && styles.tileLabelSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* "Other" doubles as the door to custom categories: name one and it is
          created, saved and selected in one step (lesson 13). */}
      {category === 'other' ? <NewCategoryPanel onCreated={setCategory} /> : null}

      {/* ----- Date: native picker + two shortcuts ----- */}
      <DateField label="Date" value={date} onChange={setDate} error={errors.date} />
      <View style={styles.quickDates}>
        <QuickDate label="Today" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <QuickDate label="Yesterday" selected={date === daysAgoISO(1)} onPress={() => setDate(daysAgoISO(1))} />
      </View>

      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Anything worth remembering"
        multiline
        style={styles.noteInput}
      />

      {/* marginTop: 'auto' pushes the buttons to the bottom on tall screens
          and lets them scroll naturally on short ones. */}
      <View style={styles.footer}>
        <Button title={expenseId ? 'Save changes' : 'Add expense'} onPress={onSave} loading={mutating} />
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
      <Text style={[styles.quickDateText, selected && styles.quickDateTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  amountCard: {
    alignItems: 'center',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.glow,
  },
  amountCardError: { borderColor: colors.danger },
  amountLabel: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.onPrimaryMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  currency: { fontSize: 28, fontWeight: '600', color: colors.onPrimaryMuted },
  amountInput: {
    fontSize: 44,
    fontWeight: '700',
    color: colors.white,
    minWidth: 100,
    textAlign: 'center',
    padding: 0, // Android adds its own padding; keep the number centred
  },
  amountError: { color: colors.white, fontSize: typography.small, marginTop: spacing.xs },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.lg },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11, fontWeight: '500', color: colors.textMuted, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.white, fontWeight: '700' },
  quickDates: { flexDirection: 'row', gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.md },
  quickDate: {
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.primarySoft,
    backgroundColor: colors.primarySoft,
  },
  quickDateSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  quickDateText: { color: colors.primaryLight, fontSize: typography.small, fontWeight: '600' },
  quickDateTextSelected: { color: colors.white },
  noteInput: { minHeight: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
});
