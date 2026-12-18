import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput, type TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { Screen } from '@/components/Screen';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import {
  getCategoryMeta,
  selectCategoryMetaMap,
  selectCategoryOptions,
  type CategoryOption,
} from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedGuard } from '@/navigation/useUnsavedGuard';
import { colors, radius, shadow, spacing, type } from '@/theme';
import { currencySymbol, formatCurrency, isValidISODate, sanitizeAmountInput, todayISO } from '@/utils/format';
import type { CategoryMeta } from '../categories';
import { CategoryChoices, CategoryPill } from '../components/CategoryDropdown';
import { DayChips } from '../components/DayChips';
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
  const toast = useToast();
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
  // After the first Save attempt, incomplete lines are highlighted LIVE, so a fixed line clears at once.
  const [submitted, setSubmitted] = useState(false);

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
  // The name is optional (it falls back to the category), so a line only needs an amount.
  const isValid = (row: DraftRow) => Number(row.amount) > 0;
  const ready = rows.filter(isValid);
  const filled = rows.filter((row) => !isBlank(row));
  const total = ready.reduce((sum, row) => sum + Number(row.amount), 0);

  // Ten typed lines must not vanish on a stray Back press.
  const releaseGuard = useUnsavedGuard(filled.length > 0, 'list of expenses');

  async function onSave() {
    if (!isValidISODate(date)) {
      void dialog.alert('Pick a valid date', 'Choose the day these expenses happened.', { tone: 'warning' });
      return;
    }
    if (filled.length === 0) {
      void dialog.alert('Nothing to save', 'Fill in at least one line with an amount.', { tone: 'info' });
      return;
    }
    const invalid = filled.filter((row) => !isValid(row));
    setSubmitted(true);
    if (invalid.length > 0) {
      void dialog.alert('Some lines are incomplete', 'Every line you started needs an amount greater than 0.', {
        tone: 'warning',
      });
      return;
    }

    const inputs: TransactionInput[] = filled.map((row) => ({
      kind: 'expense',
      title: row.title.trim() || getCategoryMeta(metaMap, row.category).label,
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
      releaseGuard();
      navigation.goBack();
      // The confirmation names the count, since that is what this sheet is for (lesson 32).
      toast.show({
        title: `${inputs.length} ${inputs.length === 1 ? 'expense' : 'expenses'} added · ${formatCurrency(total)}`,
      });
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
          {ready.length} {ready.length === 1 ? 'expense' : 'expenses'}
        </Text>
        <DayChips value={date} onChange={setDate} />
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
            bad={submitted && !isBlank(row) && !isValid(row)}
            onNext={index === rows.length - 1 ? addRow : undefined}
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
          title={ready.length > 1 ? `Save all ${ready.length}` : 'Save'}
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
  /** last line only: the amount's Next key starts a new line */
  onNext?: () => void;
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
  onNext,
}: DraftLineProps) {
  const amountRef = useRef<TextInputRef>(null);
  return (
    <View style={[styles.line, index > 0 && styles.lineDivider, bad && styles.lineBad]}>
      <View style={styles.lineMain}>
        <CategoryPill
          meta={meta}
          open={open}
          onPress={onToggle}
          accessibilityLabel={`Category of expense ${index + 1}: ${meta.label}. Tap to change`}
        />
        <TextInput
          value={row.title}
          onChangeText={(text) => onChange({ title: text })}
          placeholder={meta.label}
          placeholderTextColor={colors.textMuted}
          style={styles.title}
          autoFocus={row.autoFocus}
          returnKeyType="next"
          // "submit" keeps the keyboard up; the default would dismiss it between the two fields.
          submitBehavior="submit"
          onSubmitEditing={() => amountRef.current?.focus()}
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
            ref={amountRef}
            returnKeyType={onNext ? 'next' : 'done'}
            submitBehavior={onNext ? 'submit' : 'blurAndSubmit'}
            onSubmitEditing={onNext}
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

      {open ? <CategoryChoices options={options} value={row.category} onPick={onPick} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 16, marginBottom: spacing.md },
  heroLabel: { ...type.label, color: colors.onPrimaryMuted },
  heroTotal: { ...type.amountXL, color: colors.white, marginTop: 2 },
  heroMeta: { ...type.caption, color: colors.onPrimaryMuted },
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
