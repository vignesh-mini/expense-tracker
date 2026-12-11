import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { colors, radius, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, formatMonth } from '@/utils/format';
import { fetchExpenses, selectExpensesStatus } from '../expensesSlice';
import { selectMonthTotal, selectMonthTotalsByCategory } from '../selectors';

/**
 * This screen contains ZERO calculation code. Everything it shows is derived
 * by memoized selectors from the same `items` array the list screen uses, so
 * the two can never disagree.
 */
export function StatsScreen() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectExpensesStatus);
  const month = currentMonthKey();
  const total = useAppSelector((state) => selectMonthTotal(state, month));
  const byCategory = useAppSelector((state) => selectMonthTotalsByCategory(state, month));

  // Tabs mount lazily, so if the user lands here first we still load data.
  useEffect(() => {
    if (status === 'idle') dispatch(fetchExpenses());
  }, [status, dispatch]);

  return (
    <Screen scroll edges={[]}>
      <Text style={styles.month}>{formatMonth(month)}</Text>
      <Text style={styles.total}>{formatCurrency(total)}</Text>

      {byCategory.length === 0 ? (
        <EmptyState
          icon="pie-chart-outline"
          title="Nothing to show yet"
          message="Add a few expenses to see where your money goes."
        />
      ) : (
        byCategory.map((row) => (
          <View key={row.category} style={styles.row}>
            <View style={styles.rowHeader}>
              <Text style={styles.rowLabel}>
                {row.label} <Text style={styles.rowCount}>({row.count})</Text>
              </Text>
              <Text style={styles.rowAmount}>
                {formatCurrency(row.total)} - {row.percent}%
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, { width: `${row.percent}%`, backgroundColor: row.color }]} />
            </View>
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  month: { fontSize: typography.small, color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 1 },
  total: { fontSize: 36, fontWeight: '700', color: colors.text, marginBottom: spacing.lg },
  row: { marginBottom: spacing.md },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  rowLabel: { fontSize: typography.body, color: colors.text, fontWeight: '500' },
  rowCount: { color: colors.textMuted, fontWeight: '400' },
  rowAmount: { fontSize: typography.small, color: colors.textMuted },
  track: { height: 10, borderRadius: radius.full, backgroundColor: colors.border, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.full },
});
