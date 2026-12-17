import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import {
  getCategoryMeta,
  selectCategoryMetaMap,
  selectCategoryOptions,
  type CategoryOption,
} from '@/features/categories/selectors';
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
import { categoryFill, type CategoryMeta } from '../categories';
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
  /** only lines added with "Add another" grab the keyboard when they appear */
  autoFocus: boolean;
}

const newRow = (key: number, category: ExpenseCategory = 'food', autoFocus = false): DraftRow => ({
  key,
  title: '',
  amount: '',
  category,
  autoFocus,
});

/**
 * "Add many for one day", built to stay SHORT (the first version was ~110px per
 * line plus a 4-row category grid on each one):
 *   - a dark hero card holds the live total and the date, chosen ONCE;
 *   - all lines live in ONE white card, each a single 52px line: a category
 *     pill that drops its choices open inline, the name, a small amount box;
 *   - only one category dropdown is open at a time, and picking closes it.
 *
 * Saving writes every line in a single Firestore batch (`addExpenses`): one
 * round trip, all or nothing. Fully blank lines are ignored, a half-filled line
 * is highlighted, and a new line starts with the previous line's category
 * because meals, fruits and groceries usually come in runs.
 */
export function AddMultipleExpensesScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const mutating = useAppSelector(selectExpensesMutating);
  const accounts = useAppSelector(selectAccounts);
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const metaMap = useAppSelector(selectCategoryMetaMap);

  const nextKey = useRef(3);
  const [date, setDate] = useState(todayISO());
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [rows, setRows] = useState<DraftRow[]>([newRow(1, 'food', true), newRow(2)]);
  // Which line's category dropdown is open (at most one).
  const [openKey, setOpenKey] = useState<number | null>(null);
  // Keys of rows that failed validation on the last save attempt.
  const [badRows, setBadRows] = useState<ReadonlySet<number>>(new Set());

  const updateRow = (key: number, patch: Partial<DraftRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const removeRow = (key: number) => setRows((current) => current.filter((row) => row.key !== key));
  const addRow = () => {
    setOpenKey(null);
    setRows((current) => [
      ...current,
      newRow(nextKey.current++, current[current.length - 1]?.category ?? 'food', true),
    ]);
  };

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
      {/* ----- Hero: the running total and the one date for every line ----- */}
      <Gradient tone="hero" style={styles.hero}>
        <Text style={styles.heroLabel}>Total for this day</Text>
        <Text style={styles.heroTotal} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(total)}
        </Text>
        <Text style={styles.heroMeta}>
          {filled.length} {filled.length === 1 ? 'expense' : 'expenses'}
        </Text>
        <View style={styles.dateRow}>
          <DayChip label="Today" selected={date === todayISO()} onPress={() => setDate(todayISO())} />
          <DayChip label="Yesterday" selected={date === daysAgoISO(1)} onPress={() => setDate(daysAgoISO(1))} />
          {/* The date pill: opens the native picker; lit when the day is neither of the two above. */}
          <DateField compact label="Date" value={date} onChange={setDate} />
        </View>
      </Gradient>

      <AccountPicker label="Paid from" value={accountId} onChange={setAccountId} allowNone />

      {/* ----- The lines: ONE card, one compact line each ----- */}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <DraftLine
            key={row.key}
            row={row}
            index={index}
            meta={getCategoryMeta(metaMap, row.category)}
            options={categoryOptions}
            bad={badRows.has(row.key)}
            open={openKey === row.key}
            canRemove={rows.length > 1}
            onChange={(patch) => updateRow(row.key, patch)}
            onToggle={() => setOpenKey(openKey === row.key ? null : row.key)}
            onPick={(category) => {
              updateRow(row.key, { category });
              setOpenKey(null);
            }}
            onRemove={() => removeRow(row.key)}
          />
        ))}
        <Pressable
          onPress={addRow}
          style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Add another expense line"
        >
          <Ionicons name="add-circle" size={20} color={colors.primary} />
          <Text style={styles.addRowText}>Add another</Text>
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Button
          title={filled.length > 1 ? `Save all ${filled.length}` : 'Save'}
          icon="checkmark"
          iconPosition="left"
          onPress={onSave}
          loading={mutating}
        />
      </View>
    </Screen>
  );
}

interface DraftLineProps {
  row: DraftRow;
  index: number;
  meta: CategoryMeta;
  options: CategoryOption[];
  bad: boolean;
  open: boolean;
  canRemove: boolean;
  onChange: (patch: Partial<DraftRow>) => void;
  onToggle: () => void;
  onPick: (category: ExpenseCategory) => void;
  onRemove: () => void;
}

/** One line: [category pill ▾] [name] [amount] [x], with the category choices unfolding underneath. */
function DraftLine({
  row,
  index,
  meta,
  options,
  bad,
  open,
  canRemove,
  onChange,
  onToggle,
  onPick,
  onRemove,
}: DraftLineProps) {
  return (
    <View style={[styles.line, index > 0 && styles.lineDivider, bad && styles.lineBad]}>
      <View style={styles.lineMain}>
        <Pressable
          onPress={onToggle}
          style={[styles.pill, { backgroundColor: categoryFill(meta) }]}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`Category of expense ${index + 1}: ${meta.label}. Tap to change`}
        >
          <Ionicons name={meta.icon} size={18} color={meta.color} />
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={12} color={meta.color} />
        </Pressable>
        <TextInput
          value={row.title}
          onChangeText={(text) => onChange({ title: text })}
          placeholder={meta.label}
          placeholderTextColor={colors.textMuted}
          style={styles.title}
          autoFocus={row.autoFocus}
          returnKeyType="next"
          accessibilityLabel={`Name of expense ${index + 1}`}
        />
        <View style={styles.amountBox}>
          <Text style={styles.currency}>{currencySymbol()}</Text>
          <TextInput
            value={row.amount}
            onChangeText={(text) => onChange({ amount: sanitizeAmountInput(text) })}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            style={styles.amount}
            selectTextOnFocus
            accessibilityLabel={`Amount of expense ${index + 1}`}
          />
        </View>
        {canRemove ? (
          <Pressable
            onPress={onRemove}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Remove expense ${index + 1}`}
          >
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {open ? (
        <View style={styles.dropdown}>
          {options.map(({ id, meta: optionMeta }) => {
            const selected = id === row.category;
            return (
              <Pressable
                key={id}
                onPress={() => onPick(id)}
                style={[
                  styles.option,
                  selected && { backgroundColor: categoryFill(optionMeta), borderColor: optionMeta.color },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Ionicons name={optionMeta.icon} size={14} color={selected ? optionMeta.color : colors.textMuted} />
                <Text style={[styles.optionText, selected && { color: optionMeta.color, fontWeight: '800' }]}>
                  {optionMeta.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/** A quick-date chip that sits on the dark hero card. */
function DayChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.dayChip, selected && styles.dayChipSelected]}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.dayChipText, selected && styles.dayChipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 16, marginBottom: spacing.md },
  heroLabel: { ...type.label, color: colors.onPrimaryMuted },
  heroTotal: { ...type.amountXL, color: colors.white, marginTop: 2 },
  heroMeta: { ...type.caption, color: colors.onPrimaryMuted },
  // Wraps so the iOS inline calendar (which DateField puts at 100% width) lands on its own line.
  dateRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: 12 },
  dayChip: {
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  dayChipSelected: { backgroundColor: colors.white },
  dayChipText: { ...type.chip, color: colors.white },
  dayChipTextSelected: { color: colors.hero },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadow.card,
  },
  line: { paddingHorizontal: spacing.sm + 2, paddingVertical: 6 },
  lineDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  lineBad: { backgroundColor: colors.dangerSoft },
  lineMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 38,
    paddingHorizontal: 9,
    borderRadius: radius.md,
  },
  title: { flex: 1, height: 38, padding: 0, color: colors.text, ...type.listTitle },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 86,
    height: 38,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
  },
  currency: { ...type.rowCaption, color: colors.textMuted, marginRight: 2 },
  amount: { flex: 1, padding: 0, color: colors.text, ...type.listAmount },

  dropdown: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 8, paddingBottom: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  optionText: { ...type.chip, color: colors.textMuted },

  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  addRowText: { ...type.link, color: colors.primary },
  pressed: { backgroundColor: colors.surfaceElevated },
  footer: { marginTop: 'auto', paddingTop: spacing.xs },
});
