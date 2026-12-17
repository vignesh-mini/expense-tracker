import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { selectCategoryOptions } from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, type } from '@/theme';
import {
  currencySymbol,
  daysAgoISO,
  formatCurrency,
  isValidISODate,
  sanitizeAmountInput,
  todayISO,
} from '@/utils/format';
import { categoryFill } from '../categories';
import { addExpenses, selectExpensesMutating } from '../expensesSlice';
import type { ExpenseCategory, TransactionInput } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddMultipleExpenses'>;

/** One line of the sheet. Strings while typing; numbers only when saving (same rule as the single form). */
interface DraftRow {
  /** stable React key: an index would re-use the wrong row's state after a delete */
  key: number;
  title: string;
  amount: string;
  category: ExpenseCategory;
}

const newRow = (key: number, category: ExpenseCategory = 'food'): DraftRow => ({
  key,
  title: '',
  amount: '',
  category,
});

/**
 * "Add many for one day": the date and the account are chosen ONCE, then every
 * line is just a name, an amount and a category. Saving writes all lines in a
 * single Firestore batch (`addExpenses`), so it is one round trip and either
 * every line lands or none does.
 *
 * Fully blank lines are ignored (the sheet always keeps a spare one ready), a
 * half-filled line is an error, and each new line starts with the previous
 * line's category because meals, fruits and groceries usually come in runs.
 */
export function AddMultipleExpensesScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const mutating = useAppSelector(selectExpensesMutating);
  const accounts = useAppSelector(selectAccounts);
  const categoryOptions = useAppSelector(selectCategoryOptions);

  const nextKey = useRef(3);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [rows, setRows] = useState<DraftRow[]>([newRow(1), newRow(2)]);
  // Keys of rows that failed validation on the last save attempt.
  const [badRows, setBadRows] = useState<ReadonlySet<number>>(new Set());

  const updateRow = (key: number, patch: Partial<DraftRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const removeRow = (key: number) => setRows((current) => current.filter((row) => row.key !== key));
  const addRow = () =>
    setRows((current) => [...current, newRow(nextKey.current++, current[current.length - 1]?.category ?? 'food')]);

  const isBlank = (row: DraftRow) => !row.title.trim() && !row.amount.trim();
  const isValid = (row: DraftRow) => row.title.trim().length > 0 && Number(row.amount) > 0;
  const filled = rows.filter((row) => !isBlank(row));
  const total = filled.filter(isValid).reduce((sum, row) => sum + Number(row.amount), 0);

  async function onSave() {
    if (!isValidISODate(date)) {
      void dialog.alert('Pick a valid date', 'Choose the day these expenses happened.', { tone: 'warning' });
      return;
    }
    if (filled.length === 0) {
      void dialog.alert('Nothing to save', 'Fill in at least one line with a name and an amount.', { tone: 'info' });
      return;
    }
    const invalid = filled.filter((row) => !isValid(row));
    setBadRows(new Set(invalid.map((row) => row.key)));
    if (invalid.length > 0) {
      void dialog.alert('Some lines are incomplete', 'Every line needs a name and an amount greater than 0.', {
        tone: 'warning',
      });
      return;
    }

    const inputs: TransactionInput[] = filled.map((row) => ({
      kind: 'expense',
      title: row.title.trim(),
      amount: Math.round(Number(row.amount) * 100) / 100, // avoid 0.1 + 0.2 style float noise
      category: row.category,
      date,
      note: '',
      accountId,
      toAccountId: null,
      recurringId: null,
      loanId: null,
      goalId: null,
    }));

    try {
      await dispatch(addExpenses(inputs)).unwrap();
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <DateField label="Date for all of them" value={date} onChange={setDate} />
      <View style={styles.quickDates}>
        <QuickDate label="Today" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
        <QuickDate label="Yesterday" selected={date === daysAgoISO(1)} onPress={() => setDate(daysAgoISO(1))} />
      </View>

      <AccountPicker label="Paid from" value={accountId} onChange={setAccountId} allowNone />

      {rows.map((row, index) => (
        <View key={row.key} style={[styles.row, badRows.has(row.key) && styles.rowBad]}>
          <View style={styles.rowHead}>
            <Text style={styles.rowNumber}>{index + 1}</Text>
            <TextInput
              value={row.title}
              onChangeText={(text) => updateRow(row.key, { title: text })}
              placeholder="What was it?"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.titleInput]}
              returnKeyType="next"
              accessibilityLabel={`Name of expense ${index + 1}`}
            />
            <View style={styles.amountBox}>
              <Text style={styles.currency}>{currencySymbol()}</Text>
              <TextInput
                value={row.amount}
                onChangeText={(text) => updateRow(row.key, { amount: sanitizeAmountInput(text) })}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                style={styles.amountInput}
                selectTextOnFocus
                accessibilityLabel={`Amount of expense ${index + 1}`}
              />
            </View>
            {rows.length > 1 ? (
              <Pressable
                onPress={() => removeRow(row.key)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove expense ${index + 1}`}
              >
                <Ionicons name="close-circle" size={22} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          {/* One tap per category: a strip, not the big grid, so ten lines stay short. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.chips}>
              {categoryOptions.map(({ id, meta }) => {
                const selected = id === row.category;
                return (
                  <Pressable
                    key={id}
                    onPress={() => updateRow(row.key, { category: id })}
                    style={[styles.chip, selected && { backgroundColor: categoryFill(meta), borderColor: meta.color }]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Ionicons name={meta.icon} size={15} color={selected ? meta.color : colors.textMuted} />
                    <Text style={[styles.chipText, selected && { color: meta.color, fontWeight: '800' }]}>
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      ))}

      <Button title="Add another" variant="secondary" icon="add" iconPosition="left" onPress={addRow} />

      <View style={styles.footer}>
        <Text style={styles.total}>
          {filled.length} {filled.length === 1 ? 'expense' : 'expenses'} · {formatCurrency(total)}
        </Text>
        <Button title="Save all" icon="checkmark" iconPosition="left" onPress={onSave} loading={mutating} />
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
  quickDates: { flexDirection: 'row', gap: spacing.sm, marginTop: -spacing.sm, marginBottom: spacing.md },
  quickDate: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.md,
  },
  quickDateSelected: { backgroundColor: colors.hero, borderColor: colors.hero },
  quickDateText: { ...type.chip, color: colors.textMuted },
  quickDateTextSelected: { color: colors.white },
  row: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: spacing.sm + 2,
    marginBottom: spacing.sm + 2,
    gap: spacing.sm,
    ...shadow.card,
  },
  rowBad: { borderColor: colors.danger },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowNumber: { ...type.stat, color: colors.textMuted, width: 16, textAlign: 'center' },
  input: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    color: colors.text,
    ...type.listTitle,
  },
  titleInput: { flex: 1 },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    width: 104,
  },
  currency: { ...type.listAmount, color: colors.textMuted, marginRight: 2 },
  amountInput: { flex: 1, paddingVertical: spacing.sm, color: colors.text, ...type.listAmount },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  chipText: { ...type.chip, color: colors.textMuted },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  total: { ...type.stat, color: colors.text, textAlign: 'center' },
});
