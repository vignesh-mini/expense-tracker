import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconTile } from '@/components/IconTile';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDate } from '@/utils/format';
import { CATEGORY_META } from '../categories';
import type { Expense } from '../types';

interface ExpenseItemProps {
  expense: Expense;
  onPress: (id: string) => void;
}

/**
 * `memo` skips re-rendering this row when its props are unchanged. In a list
 * of 200 rows, editing ONE expense re-renders one row instead of 200.
 * For that to work the parent must pass a STABLE onPress (see useCallback in
 * ExpensesListScreen).
 */
export const ExpenseItem = memo(function ExpenseItem({ expense, onPress }: ExpenseItemProps) {
  const meta = CATEGORY_META[expense.category];

  return (
    <Pressable
      onPress={() => onPress(expense.id)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${expense.title}, ${formatCurrency(expense.amount)}`}
    >
      {/* The raised tile from the design; the icon keeps its category colour so rows scan fast. */}
      <IconTile icon={meta.icon} color={meta.color} size={44} iconSize={22} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {expense.title}
        </Text>
        <Text style={styles.meta}>
          {meta.label} - {formatDate(expense.date)}
        </Text>
      </View>
      <Text style={styles.amount}>{formatCurrency(expense.amount)}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { backgroundColor: colors.surfaceElevated },
  body: { flex: 1 },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  meta: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  amount: { fontSize: typography.body, fontWeight: '700', color: colors.text },
});
