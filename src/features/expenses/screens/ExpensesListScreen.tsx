import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useCallback, useEffect } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { colors, radius, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, formatMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { fetchExpenses, selectExpensesError, selectExpensesStatus } from '../expensesSlice';
import { selectAllExpenses, selectExpensesForMonth, selectMonthTotal } from '../selectors';
import type { Expense } from '../types';

export function ExpensesListScreen() {
  // Thanks to the global declaration in navigation/types.ts this is fully typed.
  const navigation = useNavigation();
  const dispatch = useAppDispatch();

  const expenses = useAppSelector(selectAllExpenses);
  const status = useAppSelector(selectExpensesStatus);
  const error = useAppSelector(selectExpensesError);

  const month = currentMonthKey();
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const monthCount = useAppSelector((state) => selectExpensesForMonth(state, month).length);

  // Fetch once when the screen first mounts for this user ('idle' resets on sign-out).
  useEffect(() => {
    if (status === 'idle') dispatch(fetchExpenses());
  }, [status, dispatch]);

  const onRefresh = useCallback(() => {
    dispatch(fetchExpenses());
  }, [dispatch]);

  // useCallback keeps the SAME function identity between renders, which is
  // what lets memo(ExpenseItem) skip re-rendering unchanged rows.
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: Expense }) => <ExpenseItem expense={item} onPress={openExpense} />,
    [openExpense],
  );

  const isFirstLoad = status === 'loading' && expenses.length === 0;

  return (
    // The tab navigator draws the header and the tab bar, so no safe-area edges here.
    <Screen edges={[]} padded={false}>
      <FlatList
        data={expenses}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.summary}>
            <Text style={styles.summaryLabel}>{formatMonth(month)}</Text>
            <Text style={styles.summaryTotal}>{formatCurrency(monthTotal)}</Text>
            <Text style={styles.summaryMeta}>
              {monthCount} {monthCount === 1 ? 'expense' : 'expenses'} this month
            </Text>
          </View>
        }
        ListEmptyComponent={
          isFirstLoad ? undefined : error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load expenses" message={error} />
          ) : (
            <EmptyState icon="receipt-outline" title="No expenses yet" message="Tap + to add your first one." />
          )
        }
        refreshControl={<RefreshControl refreshing={status === 'loading'} onRefresh={onRefresh} />}
      />

      <Pressable
        onPress={() => navigation.navigate('AddEditExpense')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <Ionicons name="add" size={30} color={colors.white} />
      </Pressable>
    </Screen>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: 96 },
  separator: { height: spacing.sm },
  summary: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  summaryLabel: {
    color: colors.primarySoft,
    fontSize: typography.small,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryTotal: { color: colors.white, fontSize: 36, fontWeight: '700', marginTop: spacing.xs },
  summaryMeta: { color: colors.primarySoft, fontSize: typography.small, marginTop: spacing.xs },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    // shadow (iOS) + elevation (Android)
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  fabPressed: { backgroundColor: colors.primaryDark },
});
