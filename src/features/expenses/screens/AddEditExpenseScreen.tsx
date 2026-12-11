import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { daysAgoISO, isValidISODate, sanitizeAmountInput, todayISO } from '@/utils/format';
import { CATEGORY_META } from '../categories';
import { addExpense, deleteExpense, selectExpensesMutating, updateExpense } from '../expensesSlice';
import { selectExpenseById } from '../selectors';
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseInput } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

type FieldErrors = Partial<Record<'title' | 'amount' | 'date', string>>;

/**
 * One screen handles both "add" and "edit": if the route carries an
 * `expenseId`, we pre-fill the form from Redux and save with updateExpense;
 * otherwise we start empty and save with addExpense.
 */
export function AddEditExpenseScreen({ route, navigation }: Props) {
  const expenseId = route.params?.expenseId;
  const existing = useAppSelector((state) => (expenseId ? selectExpenseById(state, expenseId) : undefined));
  const mutating = useAppSelector(selectExpensesMutating);
  const dispatch = useAppDispatch();

  // Keep inputs as strings while typing; convert to numbers only on submit.
  const [title, setTitle] = useState(existing?.title ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory>(existing?.category ?? 'food');
  const [date, setDate] = useState(existing?.date ?? todayISO());
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});

  /** Returns a clean ExpenseInput, or null (and sets field errors) if invalid. */
  function validate(): ExpenseInput | null {
    const next: FieldErrors = {};
    const parsedAmount = Number(amount.replace(/,/g, ''));

    if (!title.trim()) next.title = 'Give this expense a name';
    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      next.amount = 'Enter an amount greater than 0';
    }
    if (!isValidISODate(date)) next.date = 'Use the format YYYY-MM-DD';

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
      Alert.alert('Could not save', String(error));
    }
  }

  function onDelete() {
    if (!expenseId) return;
    Alert.alert('Delete expense?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await dispatch(deleteExpense(expenseId)).unwrap();
            navigation.goBack();
          } catch (error) {
            Alert.alert('Could not delete', String(error));
          }
        },
      },
    ]);
  }

  return (
    // The stack header protects the top; we only need the bottom edge.
    <Screen scroll edges={['bottom']}>
      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder="Lunch with team"
        autoFocus={!expenseId}
      />
      <TextField
        label="Amount"
        value={amount}
        onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
        error={errors.amount}
        placeholder="0.00"
        keyboardType="decimal-pad"
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.chips}>
        {EXPENSE_CATEGORIES.map((key) => {
          const meta = CATEGORY_META[key];
          const selected = key === category;
          return (
            <Pressable
              key={key}
              onPress={() => setCategory(key)}
              style={[styles.chip, selected && { backgroundColor: meta.color, borderColor: meta.color }]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Ionicons name={meta.icon} size={16} color={selected ? colors.white : meta.color} />
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{meta.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label="Date"
        value={date}
        onChangeText={setDate}
        error={errors.date}
        placeholder="YYYY-MM-DD"
        autoCapitalize="none"
      />
      <View style={styles.quickDates}>
        <QuickDate label="Today" onPress={() => setDate(todayISO())} />
        <QuickDate label="Yesterday" onPress={() => setDate(daysAgoISO(1))} />
      </View>

      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Anything worth remembering"
        multiline
        style={styles.noteInput}
      />

      <Button title={expenseId ? 'Save changes' : 'Add expense'} onPress={onSave} loading={mutating} />
      {expenseId ? (
        <Button title="Delete" variant="danger" onPress={onDelete} disabled={mutating} style={styles.delete} />
      ) : null}
    </Screen>
  );
}

function QuickDate({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.quickDate} hitSlop={6}>
      <Text style={styles.quickDateText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: typography.small, color: colors.text, fontWeight: '500' },
  chipTextSelected: { color: colors.white },
  quickDates: { flexDirection: 'row', gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.md },
  quickDate: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
  },
  quickDateText: { color: colors.primaryDark, fontSize: typography.small, fontWeight: '600' },
  noteInput: { minHeight: 80, textAlignVertical: 'top', paddingTop: spacing.sm },
  delete: { marginTop: spacing.sm },
});
