import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { BarChart, type BarChartPoint } from '@/components/charts/BarChart';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SkeletonDashboard } from '@/components/Skeleton';
import { selectAccountBalances, selectNetWorth } from '@/features/accounts/selectors';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { BudgetProgressRow } from '@/features/budgets/components/BudgetProgressRow';
import { selectBudgetAlerts, selectBudgetLines, selectHasBudget } from '@/features/budgets/selectors';
import type { BudgetStatus } from '@/features/budgets/types';
import {
  selectDailyTotalsForMonth,
  selectMonthCashFlow,
  selectMonthComparison,
  selectMonthIncomeByCategory,
  selectMonthlyTotalsForYear,
  selectMonthTotal,
  selectMonthTotalsByCategory,
  selectYearCashFlow,
  selectYearIncomeByCategory,
  selectYearTotal,
  selectYearTotalsByCategory,
  type CategoryTotal,
  type MonthComparison,
  type TimePoint,
} from '@/features/expenses/selectors';
import { colors, radius, spacing, typography } from '@/theme';
import {
  currentMonthKey,
  currentYearKey,
  daysInMonth,
  formatCurrency,
  formatDate,
  formatMonth,
  formatMonthShort,
  shiftMonth,
  todayISO,
} from '@/utils/format';
import { AccountsCard } from '../components/AccountsCard';
import { CashFlowCard } from '../components/CashFlowCard';
import { PeriodHeader, type Period } from '../components/PeriodHeader';
import { StatTile } from '../components/StatTile';

/**
 * The dashboard contains almost no calculation code. Everything heavy is a
 * memoized selector; what remains here is "which of the two periods am I
 * showing" plus a few one-liners (average, peak) that are cheap enough to
 * recompute on every render.
 *
 * Hooks cannot be called conditionally, so BOTH the month and the year
 * selectors run on every render. That is fine: memoized selectors return the
 * cached result instantly when their inputs did not change.
 */
export function DashboardScreen() {
  const navigation = useNavigation();
  const [period, setPeriod] = useState<Period>('month');
  const [month, setMonth] = useState(currentMonthKey);
  const [year, setYear] = useState(currentYearKey);

  // ----- month data -----
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const dailyTotals = useAppSelector((state) => selectDailyTotalsForMonth(state, month));
  const monthByCategory = useAppSelector((state) => selectMonthTotalsByCategory(state, month));
  const comparison = useAppSelector((state) => selectMonthComparison(state, month));
  const budgetLines = useAppSelector((state) => selectBudgetLines(state, month));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const hasBudget = useAppSelector(selectHasBudget);
  const monthFlow = useAppSelector((state) => selectMonthCashFlow(state, month));
  const monthIncomeByCategory = useAppSelector((state) => selectMonthIncomeByCategory(state, month));

  // ----- year data -----
  const yearTotal = useAppSelector((state) => selectYearTotal(state, year));
  const monthlyTotals = useAppSelector((state) => selectMonthlyTotalsForYear(state, year));
  const yearByCategory = useAppSelector((state) => selectYearTotalsByCategory(state, year));
  const yearFlow = useAppSelector((state) => selectYearCashFlow(state, year));
  const yearIncomeByCategory = useAppSelector((state) => selectYearIncomeByCategory(state, year));

  // ----- accounts (lesson 15): balances are derived from the same transactions -----
  const accountRows = useAppSelector(selectAccountBalances);
  const netWorth = useAppSelector(selectNetWorth);

  const isMonth = period === 'month';
  const today = todayISO();
  const thisMonth = currentMonthKey();
  const thisYear = currentYearKey();

  const total = isMonth ? monthTotal : yearTotal;
  const series: TimePoint[] = isMonth ? dailyTotals : monthlyTotals;
  const byCategory = isMonth ? monthByCategory : yearByCategory;
  const flow = isMonth ? monthFlow : yearFlow;
  const incomeByCategory = isMonth ? monthIncomeByCategory : yearIncomeByCategory;
  const isCurrentPeriod = isMonth ? month === thisMonth : year === thisYear;

  // Averages only over slots that have HAPPENED: dividing this month's total
  // by 31 on the 5th would make every month look cheap.
  const elapsed = isMonth ? elapsedDays(month, today) : elapsedMonths(year, thisMonth);
  const average = elapsed > 0 ? total / elapsed : 0;
  const peak = series.reduce<TimePoint | null>(
    (best, point) => (point.total > (best?.total ?? 0) ? point : best),
    null,
  );

  const chartData: BarChartPoint[] = series.map((point) => ({
    key: point.key,
    label: point.label,
    title: isMonth ? formatDate(point.key) : formatMonth(point.key),
    value: point.total,
  }));

  const budgetStatusByCategory = new Map(budgetLines.map((line) => [line.key, line.status]));

  const shift = (delta: number) => {
    if (isMonth) setMonth(shiftMonth(month, delta));
    else setYear(String(Number(year) + delta));
  };
  const jumpToNow = () => {
    setMonth(thisMonth);
    setYear(thisYear);
  };
  const openBudget = () => navigation.navigate('Budget');
  const openAccounts = () => navigation.navigate('Accounts');
  const addIncome = () => navigation.navigate('AddEditExpense', { kind: 'income' });
  // The row knows its category, the screen knows the period: together they are the params.
  const openCategory = (category: string) =>
    navigation.navigate('CategoryExpenses', { category, period: isMonth ? month : year });

  // First load (lesson 26): grey cards in the real layout instead of a flash of zeros.
  const loading = useAppSelector(selectExpensesLoading);
  if (loading) {
    return (
      <Screen scroll edges={[]}>
        <SkeletonDashboard />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={[]}>
      <PeriodHeader
        period={period}
        onPeriodChange={setPeriod}
        label={isMonth ? formatMonth(month) : year}
        onPrev={() => shift(-1)}
        onNext={() => shift(1)}
        showNow={!isCurrentPeriod}
        onNow={jumpToNow}
      />

      {isMonth ? <BudgetAlertBanner alerts={alerts} onPress={openBudget} /> : null}

      <CashFlowCard flow={flow} onAddIncome={addIncome} />
      {/* Lesson 22: the longer view lives on its own screen. */}
      <View style={styles.reportsRow}>
        <Button
          title="Reports & export"
          variant="secondary"
          size="sm"
          icon="trending-up-outline"
          onPress={() => navigation.navigate('Reports')}
        />
      </View>

      <View style={styles.tiles}>
        <StatTile label={isMonth ? 'Daily avg' : 'Monthly avg'} value={formatCurrency(average)} />
        <StatTile
          label={isMonth ? 'Top day' : 'Top month'}
          value={peak && peak.total > 0 ? formatCurrency(peak.total) : '-'}
          hint={peak && peak.total > 0 ? (isMonth ? formatDate(peak.key) : formatMonthShort(peak.key)) : undefined}
        />
      </View>

      {isMonth ? <ComparisonLine comparison={comparison} month={month} /> : null}

      {total === 0 && flow.income === 0 ? (
        <EmptyState
          icon="bar-chart-outline"
          title={`Nothing in ${isMonth ? formatMonth(month) : year}`}
          message="Add a few expenses to see where your money goes."
        />
      ) : (
        <>
          <Card title={isMonth ? 'Spending by day' : 'Spending by month'}>
            <BarChart
              data={chartData}
              highlightKey={isMonth ? today : thisMonth}
              labelEvery={isMonth ? 5 : 1}
              referenceValue={average}
              referenceLabel="avg"
              formatValue={formatCurrency}
            />
          </Card>

          <Card title="By category">
            {byCategory.map((row, index) => (
              <CategoryRow
                key={row.category}
                row={row}
                rank={index + 1}
                budgetStatus={isMonth ? budgetStatusByCategory.get(row.category) : undefined}
                onPress={() => openCategory(row.category)}
              />
            ))}
          </Card>
        </>
      )}

      {incomeByCategory.length > 0 ? (
        <Card title="Income sources">
          {incomeByCategory.map((row, index) => (
            <CategoryRow key={row.category} row={row} rank={index + 1} onPress={() => openCategory(row.category)} />
          ))}
        </Card>
      ) : null}

      <AccountsCard rows={accountRows} netWorth={netWorth} onManage={openAccounts} />

      {isMonth ? (
        <Card title="Budget" action={hasBudget ? { label: 'Edit', onPress: openBudget } : undefined}>
          {hasBudget ? (
            budgetLines.map((line) => <BudgetProgressRow key={line.key} line={line} />)
          ) : (
            <>
              <Text style={styles.budgetIntro}>
                Set a monthly cap, or caps per category, and the app warns you before you overspend.
              </Text>
              <Button title="Set a budget" variant="secondary" onPress={openBudget} />
            </>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

/** "December 2025" is in the past -> 31; is the current month -> today's day number; future -> 0 */
function elapsedDays(month: string, today: string): number {
  const thisMonth = today.slice(0, 7);
  if (month < thisMonth) return daysInMonth(month); // "YYYY-MM" strings compare correctly
  if (month > thisMonth) return 0;
  return Number(today.slice(8));
}

function elapsedMonths(year: string, thisMonth: string): number {
  const thisYear = thisMonth.slice(0, 4);
  if (year < thisYear) return 12;
  if (year > thisYear) return 0;
  return Number(thisMonth.slice(5));
}

function ComparisonLine({ comparison, month }: { comparison: MonthComparison; month: string }) {
  const previousName = formatMonthShort(shiftMonth(month, -1));
  if (comparison.changePercent === null) {
    return <Text style={styles.comparison}>Nothing recorded in {previousName} to compare against.</Text>;
  }
  const up = comparison.changePercent > 0;
  const same = comparison.changePercent === 0;
  const color = same ? colors.textMuted : up ? colors.danger : colors.success;
  return (
    <View style={styles.comparisonRow}>
      <Ionicons name={same ? 'remove' : up ? 'trending-up' : 'trending-down'} size={18} color={color} />
      <Text style={[styles.comparison, { color }]}>
        {same
          ? `Same as ${previousName}`
          : `${Math.abs(comparison.changePercent)}% ${up ? 'more' : 'less'} than ${previousName} (${formatCurrency(
              comparison.previous,
            )})`}
      </Text>
    </View>
  );
}

interface CategoryRowProps {
  row: CategoryTotal;
  rank: number;
  budgetStatus?: BudgetStatus;
  onPress: () => void;
}

/** A breakdown row is also a link: tap it to see the expenses behind the number. */
function CategoryRow({ row, rank, budgetStatus, onPress }: CategoryRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.categoryRow, pressed && styles.categoryRowPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${row.label}, ${row.count} expenses, ${formatCurrency(row.total)}. Show them`}
    >
      <View style={styles.categoryHeader}>
        <View style={[styles.dot, { backgroundColor: row.color }]} />
        <Text style={styles.categoryLabel} numberOfLines={1}>
          {row.label} <Text style={styles.categoryCount}>({row.count})</Text>
        </Text>
        {budgetStatus === 'over' ? <Text style={styles.overTag}>over budget</Text> : null}
        <Text style={styles.categoryAmount}>
          {formatCurrency(row.total)} <Text style={styles.categoryPercent}>{row.percent}%</Text>
        </Text>
        <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${row.percent}%`, backgroundColor: row.color }]} />
      </View>
      {rank === 1 ? <Text style={styles.topTag}>Biggest category this period</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reportsRow: { alignItems: 'flex-end', marginTop: -spacing.xs, marginBottom: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  comparisonRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.md },
  comparison: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.md, flexShrink: 1 },
  budgetIntro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.md },
  // Negative margin + equal padding: the pressed tint reaches the card edge without moving the content.
  categoryRow: {
    marginBottom: spacing.xs,
    marginHorizontal: -spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  categoryRowPressed: { backgroundColor: colors.surfaceElevated },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  categoryLabel: { flex: 1, fontSize: typography.body, fontWeight: '500', color: colors.text },
  categoryCount: { color: colors.textMuted, fontWeight: '400' },
  overTag: { fontSize: 11, fontWeight: '700', color: colors.danger, textTransform: 'uppercase' },
  categoryAmount: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  categoryPercent: { color: colors.textMuted, fontWeight: '400' },
  track: { height: 6, borderRadius: radius.full, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  topTag: { fontSize: 11, color: colors.textMuted, marginTop: spacing.xs },
});
