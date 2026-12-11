import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts } from '@/features/budgets/selectors';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, formatDayHeading, formatMonth, shiftMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { fetchExpenses, selectExpenseItems, selectExpensesError, selectExpensesStatus } from '../expensesSlice';
import { selectMonthSections, selectMonthTotal, type ExpenseSection } from '../selectors';
import type { Expense } from '../types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];
type SectionHeaderInfo = { section: SectionListData<Expense, ExpenseSection> };

/**
 * The list is grouped BY DAY with a subtotal per day, and can page through
 * months. Grouping uses SectionList, FlatList's sibling that takes
 * `sections: { data: Item[] }[]` and renders a header before each group.
 */
export function ExpensesListScreen() {
  // Thanks to the global declaration in navigation/types.ts this is fully typed.
  const navigation = useNavigation();
  const dispatch = useAppDispatch();

  const status = useAppSelector(selectExpensesStatus);
  const error = useAppSelector(selectExpensesError);
  const hasAnyExpenses = useAppSelector((state) => selectExpenseItems(state).length > 0);

  // Which month is shown. Local state, not Redux: no other screen needs it.
  const [month, setMonth] = useState(currentMonthKey);
  const sections = useAppSelector((state) => selectMonthSections(state, month));
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const monthCount = sections.reduce((count, section) => count + section.data.length, 0);
  const isCurrentMonth = month === currentMonthKey();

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

  const renderSectionHeader = useCallback(
    ({ section }: SectionHeaderInfo) => (
      <View style={styles.dayHeader}>
        <Text style={styles.dayTitle}>{formatDayHeading(section.date)}</Text>
        <Text style={styles.dayTotal}>{formatCurrency(section.total)}</Text>
      </View>
    ),
    [],
  );

  const isFirstLoad = status === 'loading' && !hasAnyExpenses;

  return (
    // The tab navigator draws the header and the tab bar, so no safe-area edges here.
    <Screen edges={[]} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <>
            <PrimaryGradient style={styles.summary}>
              <View style={styles.summaryRow}>
                <NavArrow icon="chevron-back" label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
                <View style={styles.summaryCenter}>
                  <Text style={styles.summaryLabel}>{formatMonth(month)}</Text>
                  <Text style={styles.summaryTotal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCurrency(monthTotal)}
                  </Text>
                  <Text style={styles.summaryMeta}>
                    {monthCount} {monthCount === 1 ? 'expense' : 'expenses'}
                  </Text>
                </View>
                <NavArrow icon="chevron-forward" label="Next month" onPress={() => setMonth(shiftMonth(month, 1))} />
              </View>
              {!isCurrentMonth ? (
                <Pressable onPress={() => setMonth(currentMonthKey())} hitSlop={8} style={styles.nowLink}>
                  <Text style={styles.nowLinkText}>Back to this month</Text>
                </Pressable>
              ) : null}
            </PrimaryGradient>
            <BudgetAlertBanner alerts={alerts} onPress={() => navigation.navigate('Tabs', { screen: 'Dashboard' })} />
          </>
        }
        ListEmptyComponent={
          isFirstLoad ? undefined : error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load expenses" message={error} />
          ) : (
            <EmptyState
              icon="receipt-outline"
              title={`No expenses in ${formatMonth(month)}`}
              message={isCurrentMonth ? 'Tap + to add your first one.' : 'Use the arrows to look at other months.'}
            />
          )
        }
        refreshControl={
          <RefreshControl refreshing={status === 'loading'} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      />

      {/* Floating action button: the Pressable clips to a circle, the gradient fills it. */}
      <Pressable
        onPress={() => navigation.navigate('AddEditExpense')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <PrimaryGradient style={styles.fabInner}>
          <Ionicons name="add" size={30} color={colors.white} />
        </PrimaryGradient>
      </Pressable>
    </Screen>
  );
}

function NavArrow({ icon, label, onPress }: { icon: IoniconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={colors.white} />
    </Pressable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: 96 },
  separator: { height: spacing.sm },
  summary: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.glow,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryCenter: { alignItems: 'center', flex: 1 },
  summaryLabel: {
    color: colors.onPrimaryMuted,
    fontSize: typography.small,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryTotal: { color: colors.white, fontSize: 36, fontWeight: '700', marginTop: spacing.xs },
  summaryMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  // "33" appended to white = 20% opacity: a glassy button on the gradient
  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: '#FFFFFF33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowPressed: { backgroundColor: '#FFFFFF55' },
  nowLink: { alignSelf: 'center', marginTop: spacing.sm },
  nowLinkText: { color: colors.white, fontSize: typography.small, fontWeight: '600', textDecorationLine: 'underline' },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  dayTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayTotal: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    overflow: 'hidden',
    ...shadow.glow,
  },
  fabInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fabPressed: { opacity: 0.85 },
});
