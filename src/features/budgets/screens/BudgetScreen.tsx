import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { LoadingScreen } from '@/components/LoadingScreen';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { CATEGORY_META } from '@/features/expenses/categories';
import { selectMonthTotal, selectMonthTotalsByCategory } from '@/features/expenses/selectors';
import { EXPENSE_CATEGORIES, type ExpenseCategory } from '@/features/expenses/types';
import type { RootStackParamList } from '@/navigation/types';
import { requestNotificationPermission } from '@/services/notifications';
import { colors, radius, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, sanitizeAmountInput } from '@/utils/format';
import { saveBudget, selectBudget, selectBudgetSaving, selectBudgetStatus } from '../budgetSlice';
import type { Budget } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Budget'>;

/** Form state is STRINGS while typing; numbers only exist after parsing on save. */
type LimitDraft = Record<ExpenseCategory, string>;

function toDraft(budget: Budget): LimitDraft {
  const draft = {} as LimitDraft;
  for (const category of EXPENSE_CATEGORIES) {
    const limit = budget.categoryLimits[category];
    draft[category] = limit ? String(limit) : '';
  }
  return draft;
}

/** "" -> null, "0" -> null, "1500.5" -> 1500.5 */
function parseLimit(text: string): number | null {
  const value = Number(text);
  return text.trim() !== '' && Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

/**
 * The outer component only decides "loading or form?". The form itself is a
 * separate component so its useState initialisers run AFTER the budget has
 * loaded; otherwise the fields would start empty and never catch up.
 */
export function BudgetScreen({ navigation }: Props) {
  const status = useAppSelector(selectBudgetStatus);
  const budget = useAppSelector(selectBudget);

  if (status === 'idle' || status === 'loading') {
    return <LoadingScreen message="Loading your budget..." />;
  }
  return <BudgetForm budget={budget} onSaved={() => navigation.goBack()} />;
}

function BudgetForm({ budget, onSaved }: { budget: Budget; onSaved: () => void }) {
  const dispatch = useAppDispatch();
  const saving = useAppSelector(selectBudgetSaving);
  const month = currentMonthKey();
  const spentTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const spentByCategory = useAppSelector((state) => selectMonthTotalsByCategory(state, month));

  const [monthlyLimit, setMonthlyLimit] = useState(budget.monthlyLimit ? String(budget.monthlyLimit) : '');
  const [limits, setLimits] = useState<LimitDraft>(() => toDraft(budget));

  const spentFor = (category: ExpenseCategory) =>
    spentByCategory.find((row) => row.category === category)?.total ?? 0;

  async function onSave() {
    const next: Budget = { monthlyLimit: parseLimit(monthlyLimit), categoryLimits: {} };
    for (const category of EXPENSE_CATEGORIES) {
      const limit = parseLimit(limits[category]);
      if (limit) next.categoryLimits[category] = limit;
    }

    try {
      await dispatch(saveBudget(next)).unwrap();
      // Ask for notification permission NOW, not at app launch: the user has
      // just asked to be warned about overspending, so the prompt makes sense.
      if (next.monthlyLimit !== null || Object.keys(next.categoryLimits).length > 0) {
        await requestNotificationPermission();
      }
      onSaved();
    } catch (error) {
      Alert.alert('Could not save', String(error));
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        Caps apply to every month. You get a warning at 80% and an alert the moment you go over.
      </Text>

      <TextField
        label="Monthly cap (all spending)"
        value={monthlyLimit}
        onChangeText={(text) => setMonthlyLimit(sanitizeAmountInput(text))}
        keyboardType="decimal-pad"
        placeholder="No cap"
      />
      <Text style={styles.hint}>Spent so far this month: {formatCurrency(spentTotal)}</Text>

      <Text style={styles.sectionLabel}>Category caps (optional)</Text>
      {EXPENSE_CATEGORIES.map((category) => {
        const meta = CATEGORY_META[category];
        return (
          <View key={category} style={styles.row}>
            <View style={[styles.iconCircle, { backgroundColor: `${meta.color}22` }]}>
              <Ionicons name={meta.icon} size={18} color={meta.color} />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowLabel}>{meta.label}</Text>
              <Text style={styles.rowHint}>{formatCurrency(spentFor(category))} this month</Text>
            </View>
            <TextInput
              value={limits[category]}
              onChangeText={(text) => setLimits((prev) => ({ ...prev, [category]: sanitizeAmountInput(text) }))}
              keyboardType="decimal-pad"
              placeholder="No cap"
              placeholderTextColor={colors.textMuted}
              style={styles.rowInput}
              accessibilityLabel={`${meta.label} cap`}
            />
          </View>
        );
      })}

      <Button title="Save budget" onPress={onSave} loading={saving} style={styles.save} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.lg },
  sectionLabel: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  iconCircle: { width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1 },
  rowLabel: { fontSize: typography.body, color: colors.text, fontWeight: '500' },
  rowHint: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  rowInput: {
    width: 110,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    fontSize: typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    textAlign: 'right',
  },
  save: { marginTop: spacing.lg },
});
