import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { IconTile } from '@/components/IconTile';
import { getAccountName, selectAccountNameMap } from '@/features/accounts/selectors';
import { displayTitle, getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing, type } from '@/theme';
import { formatCurrency, formatDateShort, formatSignedCurrency } from '@/utils/format';
import { othersShare, ownAmount } from '@/features/splits/split';
import { categoryFill } from '../categories';
import { selectPendingExpenseIds } from '../expensesSlice';
import type { Transaction } from '../types';
import { useT } from '@/i18n';

interface ExpenseItemProps {
  expense: Transaction;
  onPress: (id: string) => void;
  /**
   * 'card' (default): a white card of its own, for the long lists.
   * 'plain': a bare row with a divider above it, to sit inside a card (Home's
   * Recent). `first` drops that divider (spec 8.6: none before the first row).
   */
  variant?: 'card' | 'plain';
  first?: boolean;
  /** false under a day heading, where the date would only repeat it */
  showDate?: boolean;
  /**
   * false on a one-category screen, where the label would only repeat the
   * title; the caption then names the account instead ("KOTAK").
   */
  showCategory?: boolean;
}

/**
 * One row for any kind of transaction (Fresh Light spec 8.6): a 34px chip in
 * the category's tint, the title over "Category · 14 Dec", and the amount on
 * the right with its direction: "−₹140.00" out (a TRUE minus sign), "+₹500.00"
 * in, plain for a transfer, which is neither spent nor earned.
 *
 * `memo` skips re-rendering this row when its props are unchanged. In a list
 * of 200 rows, editing ONE expense re-renders one row instead of 200.
 * For that to work the parent must pass a STABLE onPress (see useCallback in
 * ExpensesListScreen). The registries it reads are memoized selectors, so
 * their identity only changes when a category or account is added.
 */
export const ExpenseItem = memo(function ExpenseItem({
  expense,
  onPress,
  variant = 'card',
  first = false,
  showDate = true,
  showCategory = true,
}: ExpenseItemProps) {
  const t = useT();
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const accountNames = useAppSelector(selectAccountNameMap);
  const meta = getCategoryMeta(metaMap, expense.category);
  // Audit H5: saved on this phone, not yet on the server. A boolean, so only THIS row re-renders
  // when its own flag flips, not every row whenever the pending list changes.
  const pending = useAppSelector((state) => selectPendingExpenseIds(state).includes(expense.id));

  const isIncome = expense.kind === 'income';
  const isTransfer = expense.kind === 'transfer';
  // A title that IS the category name ("Other", "Groceries") would print it twice, title and
  // caption; the caption names the paying account instead, which says something new.
  const title = displayTitle(expense.title, expense.category, meta);
  const titleIsCategory = title.trim().toLowerCase() === meta.label.toLowerCase();
  // The caption is built from parts, so a screen can drop the ones it already shows.
  const caption = [
    isTransfer
      ? `${getAccountName(accountNames, expense.accountId)} → ${getAccountName(accountNames, expense.toAccountId)}`
      : showCategory && !titleIsCategory
        ? meta.label
        : expense.accountId
          ? getAccountName(accountNames, expense.accountId)
          : null,
    // Lesson 38: the row shows the whole bill; the caption says what part of it was yours.
    othersShare(expense) > 0 ? t.splits.rowCaption(formatCurrency(ownAmount(expense))) : null,
    showDate ? formatDateShort(expense.date) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const marks = `${expense.recurringId ? '↻ ' : ''}${expense.goalId ? '⚑ ' : ''}`;
  const amount = formatSignedCurrency(expense.amount, isIncome ? 'in' : isTransfer ? 'none' : 'out');

  return (
    <Pressable
      onPress={() => onPress(expense.id)}
      style={({ pressed }) => [
        variant === 'card' ? styles.card : styles.plain,
        variant === 'plain' && !first && styles.divider,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${isIncome ? 'received' : isTransfer ? 'transferred' : 'spent'} ${amount}${pending ? ', not synced yet' : ''}`}
    >
      <IconTile icon={meta.icon} color={meta.color} tint={categoryFill(meta)} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {caption || marks || pending ? (
          <Text style={styles.meta} numberOfLines={1}>
            {pending ? <Text style={styles.pending}>⏳ {t.expenses.notSynced} · </Text> : null}
            {marks}
            {caption}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.amount, isIncome && styles.income, isTransfer && styles.transfer]}>{amount}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    paddingVertical: spacing.md - 4,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.tile,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  // Spec 8.6: 50px rows; the -16 margins let the pressed tint reach the card's edges.
  plain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    minHeight: 50,
    paddingVertical: spacing.sm,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  pressed: { backgroundColor: colors.pressed },
  body: { flex: 1 },
  title: { ...type.listTitle, color: colors.text },
  meta: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  amount: { ...type.listAmount, color: colors.text, textAlign: 'right' },
  income: { color: colors.primaryLight },
  transfer: { color: colors.textMuted },
  pending: { color: colors.warning, fontWeight: '700' },
});
