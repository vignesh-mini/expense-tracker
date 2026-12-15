import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { Gradient } from '@/components/Gradient';
import { IconTile } from '@/components/IconTile';
import { getAccountName, selectAccountNameMap } from '@/features/accounts/selectors';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDate } from '@/utils/format';
import type { Transaction } from '../types';

interface ExpenseItemProps {
  expense: Transaction;
  onPress: (id: string) => void;
}

/** "#D946EF" -> "#D946EF29": the category colour at 16% alpha, for the tile wash. */
const wash = (hex: string) => (hex.length === 7 ? `${hex}29` : colors.primarySoft);

/**
 * One row for any kind of transaction. Expenses look as they always did;
 * income is green with a "+"; a transfer shows "From → To" and a muted amount
 * because it is neither spent nor earned.
 *
 * Design refresh (lesson 26): the row is a sheened surface and the icon sits
 * on a wash of its category colour, so a list scans by colour before by text.
 *
 * `memo` skips re-rendering this row when its props are unchanged. In a list
 * of 200 rows, editing ONE expense re-renders one row instead of 200.
 * For that to work the parent must pass a STABLE onPress (see useCallback in
 * ExpensesListScreen). The registries it reads are memoized selectors, so
 * their identity only changes when a category or account is added.
 */
export const ExpenseItem = memo(function ExpenseItem({ expense, onPress }: ExpenseItemProps) {
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const accountNames = useAppSelector(selectAccountNameMap);
  const meta = getCategoryMeta(metaMap, expense.category);

  const isIncome = expense.kind === 'income';
  const isTransfer = expense.kind === 'transfer';
  const detail = isTransfer
    ? `${getAccountName(accountNames, expense.accountId)} → ${getAccountName(accountNames, expense.toAccountId)}`
    : expense.accountId
      ? `${meta.label} · ${getAccountName(accountNames, expense.accountId)}`
      : meta.label;

  return (
    <Pressable
      onPress={() => onPress(expense.id)}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${expense.title}, ${isIncome ? 'received' : isTransfer ? 'transferred' : 'spent'} ${formatCurrency(expense.amount)}`}
    >
      <Gradient tone="surface" style={styles.row}>
        <IconTile icon={meta.icon} color={meta.color} tint={wash(meta.color)} size={44} iconSize={22} />
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={1}>
            {expense.title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {expense.recurringId ? '↻ ' : ''}
            {expense.goalId ? '⚑ ' : ''}
            {detail} · {formatDate(expense.date)}
          </Text>
        </View>
        <Text style={[styles.amount, isIncome && styles.income, isTransfer && styles.transfer]}>
          {isIncome ? '+' : ''}
          {formatCurrency(expense.amount)}
        </Text>
      </Gradient>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrapper: { borderRadius: radius.lg },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
  },
  body: { flex: 1 },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  meta: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  amount: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  income: { color: colors.success },
  transfer: { color: colors.textMuted, fontWeight: '600' },
});
