import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { BarChart, type BarChartPoint } from '@/components/charts/BarChart';
import { isDayTick } from '@/components/charts/scale';
import { Screen } from '@/components/Screen';
import { SkeletonDashboard } from '@/components/Skeleton';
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
  selectMonthSpendingByCategory,
  selectYearCashFlow,
  selectYearIncomeByCategory,
  selectYearTotal,
  selectYearSpendingByCategory,
  type CategoryTotal,
  type MonthComparison,
  type TimePoint,
} from '@/features/expenses/selectors';
import { chart, colors, layout, radius, shadow, spacing, type } from '@/theme';
import {
  currentMonthKey,
  currentYearKey,
  daysInMonth,
  formatCurrency,
  formatCurrencyShort,
  formatDateShort,
  formatMonth,
  formatMonthShort,
  shiftMonth,
  todayISO,
} from '@/utils/format';
import { CashFlowCard } from '../components/CashFlowCard';
import { PeriodHeader, type Period } from '../components/PeriodHeader';
import { StatTile } from '../components/StatTile';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { categoryFill } from '@/features/expenses/categories';
import { useT } from '@/i18n';
import type { Anomaly } from '../anomalies';
import { anomalyCaption, anomalyTitle } from '../anomalyText';
import { selectSpendingAnomalies } from '../selectors';

/**
 * Insights (the "Dashboard" route; Fresh Light spec 9.2). Top to bottom:
 *
 *   title + Month | Year     month switcher
 *   cash-flow card           money in, split into spent / set aside / left
 *   two stat tiles           daily average, top day
 *   spending by day          one bar per day so far, the peak in red
 *   Reports & export         the long view (lesson 22)
 *
 * followed by the breakdowns the spec has not drawn yet (by category, income
 * sources, budget) in plain white cards.
 *
 * The screen contains almost no calculation code. Everything heavy is a
 * memoized selector; what remains is "which of the two periods am I showing"
 * plus a few one-liners (average, peak). Hooks cannot be called conditionally,
 * so BOTH the month and the year selectors run on every render; memoized
 * selectors return their cached result instantly when nothing changed.
 */
export function DashboardScreen() {
  const t = useT();
  const navigation = useNavigation();
  const [period, setPeriod] = useState<Period>('month');
  const [month, setMonth] = useState(currentMonthKey);
  const [year, setYear] = useState(currentYearKey);
  // The tapped bar, shown in the chart header instead of the average (spec 11.1 "tooltip").
  const [selectedBar, setSelectedBar] = useState<BarChartPoint | null>(null);

  // ----- month data -----
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const dailyTotals = useAppSelector((state) => selectDailyTotalsForMonth(state, month));
  const monthByCategory = useAppSelector((state) => selectMonthSpendingByCategory(state, month));
  const comparison = useAppSelector((state) => selectMonthComparison(state, month));
  const budgetLines = useAppSelector((state) => selectBudgetLines(state, month));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const hasBudget = useAppSelector(selectHasBudget);
  const monthFlow = useAppSelector((state) => selectMonthCashFlow(state, month));
  const monthIncomeByCategory = useAppSelector((state) => selectMonthIncomeByCategory(state, month));
  // Lesson 47: what looks unusual so far; only meaningful for the month that is still running.
  const anomalies = useAppSelector((state) => selectSpendingAnomalies(state, todayISO()));
  const metaMap = useAppSelector(selectCategoryMetaMap);

  // ----- year data -----
  const yearTotal = useAppSelector((state) => selectYearTotal(state, year));
  const monthlyTotals = useAppSelector((state) => selectMonthlyTotalsForYear(state, year));
  const yearByCategory = useAppSelector((state) => selectYearSpendingByCategory(state, year));
  const yearFlow = useAppSelector((state) => selectYearCashFlow(state, year));
  const yearIncomeByCategory = useAppSelector((state) => selectYearIncomeByCategory(state, year));

  const isMonth = period === 'month';
  const today = todayISO();
  const thisMonth = currentMonthKey();
  const thisYear = currentYearKey();

  const total = isMonth ? monthTotal : yearTotal;
  const byCategory = isMonth ? monthByCategory : yearByCategory;
  const flow = isMonth ? monthFlow : yearFlow;
  const incomeByCategory = isMonth ? monthIncomeByCategory : yearIncomeByCategory;
  const isCurrentPeriod = isMonth ? month === thisMonth : year === thisYear;

  // Averages only over slots that have HAPPENED: dividing this month's total
  // by 31 on the 5th would make every month look cheap. The chart follows the
  // same rule for days (the spec's December frame, drawn on the 15th, shows 15 bars).
  const elapsed = isMonth ? elapsedDays(month, today) : elapsedMonths(year, thisMonth);
  const average = elapsed > 0 ? total / elapsed : 0;
  const series: TimePoint[] = isMonth ? dailyTotals.slice(0, elapsed) : monthlyTotals;
  const peak = series.reduce<TimePoint | null>(
    (best, point) => (point.total > (best?.total ?? 0) ? point : best),
    null,
  );
  const peakName = peak ? (isMonth ? formatDateShort(peak.key, today) : formatMonthShort(peak.key)) : '';

  const chartData: BarChartPoint[] = series.map((point, index) => ({
    key: point.key,
    // Days: 1, 5, 10, 15 ... Months: J F M A M J J A S O N D.
    label: isMonth ? (isDayTick(index + 1) ? String(index + 1) : null) : formatMonthShort(point.key).charAt(0),
    title: isMonth ? formatDateShort(point.key, today) : formatMonth(point.key),
    value: point.total,
  }));
  const chartSummary =
    t.insights.chartSummary(isMonth, formatCurrencyShort(average)) +
    (peak ? t.insights.chartPeak(formatCurrencyShort(peak.total), peakName) : '');

  const budgetStatusByCategory = new Map(budgetLines.map((line) => [line.key, line.status]));

  // Changing what is shown clears the tapped bar in the same event (never in an effect).
  const shift = (delta: number) => {
    setSelectedBar(null);
    if (isMonth) setMonth(shiftMonth(month, delta));
    else setYear(String(Number(year) + delta));
  };
  const changePeriod = (next: Period) => {
    setSelectedBar(null);
    setPeriod(next);
  };
  const openBudget = () => navigation.navigate('Budget');
  // A category's pace opens its entries this month; a big entry opens the entry itself.
  const openAnomaly = (anomaly: Anomaly) =>
    anomaly.kind === 'pace'
      ? navigation.navigate('CategoryExpenses', { category: anomaly.category, period: month })
      : navigation.navigate('AddEditExpense', { expenseId: anomaly.transaction.id });
  const addIncome = () => navigation.navigate('AddEditExpense', { kind: 'income' });
  // The row knows its category, the screen knows the period: together they are the params.
  const openCategory = (category: string) =>
    navigation.navigate('CategoryExpenses', { category, period: isMonth ? month : year });

  const header = (
    <PeriodHeader
      title={t.insights.title}
      period={period}
      onPeriodChange={changePeriod}
      label={isMonth ? formatMonth(month) : year}
      onPrev={() => shift(-1)}
      onNext={() => shift(1)}
      canGoNext={!isCurrentPeriod}
    />
  );

  // First load (lesson 26): grey cards in the real layout instead of a flash of zeros.
  const loading = useAppSelector(selectExpensesLoading);
  if (loading) {
    return (
      <Screen scroll edges={['top']}>
        <View style={styles.top}>{header}</View>
        <SkeletonDashboard />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['top']}>
      <View style={styles.top}>{header}</View>

      {isMonth ? <BudgetAlertBanner alerts={alerts} onPress={openBudget} /> : null}

      {isMonth && isCurrentPeriod && anomalies.length > 0 ? (
        <Card title={t.anomalies.title} tone="warning">
          {anomalies.map((anomaly, index) => {
            const meta = getCategoryMeta(
              metaMap,
              anomaly.kind === 'pace' ? anomaly.category : anomaly.transaction.category,
            );
            return (
              <ListRow
                key={anomaly.key}
                first={index === 0}
                icon={anomaly.kind === 'pace' ? meta.icon : 'flame-outline'}
                color={meta.color}
                tint={categoryFill(meta)}
                title={anomalyTitle(anomaly, metaMap)}
                caption={anomalyCaption(t, anomaly, metaMap)}
                value={
                  anomaly.kind === 'pace'
                    ? t.anomalies.above(anomaly.percentAbove)
                    : formatCurrency(anomaly.transaction.amount)
                }
                valueTone="danger"
                onPress={() => openAnomaly(anomaly)}
              />
            );
          })}
        </Card>
      ) : null}

      <CashFlowCard flow={flow} onAddIncome={addIncome} />

      <View style={styles.tiles}>
        <StatTile
          label={isMonth ? t.insights.dailyAverage : t.insights.monthlyAverage}
          value={formatCurrency(average)}
          tint="lavender"
        />
        <StatTile
          label={
            peak
              ? `${isMonth ? t.insights.topDay : t.insights.topMonth} · ${peakName}`
              : isMonth
                ? t.insights.topDay
                : t.insights.topMonth
          }
          value={peak ? formatCurrency(peak.total) : '—'}
          tint="peach"
        />
      </View>

      {isMonth ? <ComparisonLine comparison={comparison} month={month} /> : null}

      {/* ----- 8.12 Spending by day ----- */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>{isMonth ? t.insights.byDay : t.insights.byMonth}</Text>
          <Text style={styles.chartMeta} numberOfLines={1}>
            {selectedBar
              ? `${selectedBar.title} · ${formatCurrency(selectedBar.value)}`
              : t.insights.avg(formatCurrencyShort(average))}
          </Text>
        </View>
        <BarChart data={chartData} average={average} onSelect={setSelectedBar} accessibilityLabel={chartSummary} />
      </View>

      {/* ----- 8.13 the primary button: label left, arrow right ----- */}
      <Pressable
        onPress={() => navigation.navigate('Reports')}
        style={({ pressed }) => [styles.reports, pressed && styles.reportsPressed]}
        accessibilityRole="button"
        accessibilityLabel={t.insights.reports}
      >
        <Text style={styles.reportsText}>{t.insights.reports}</Text>
        <Ionicons name="arrow-up-outline" size={18} color={colors.white} style={styles.reportsArrow} />
      </Pressable>

      {/* Lessons 42 and 53: the same period, read as a review against the one before. */}
      <Button
        title={isMonth ? t.review.open(formatMonth(month)) : t.yearReview.open(year)}
        icon="calendar-outline"
        iconPosition="left"
        size="sm"
        variant="secondary"
        onPress={() =>
          isMonth ? navigation.navigate('MonthReview', { month }) : navigation.navigate('YearReview', { year })
        }
        style={styles.review}
      />

      {/* ----- not yet drawn in the spec: the breakdowns, as plain white cards ----- */}
      {byCategory.length > 0 ? (
        <Card title={t.insights.byCategory}>
          {byCategory.map((row, index) => (
            <CategoryRow
              key={row.category}
              row={row}
              first={index === 0}
              budgetStatus={isMonth ? budgetStatusByCategory.get(row.category) : undefined}
              onPress={() => openCategory(row.category)}
            />
          ))}
        </Card>
      ) : null}

      {incomeByCategory.length > 0 ? (
        <Card title={t.insights.incomeSources}>
          {incomeByCategory.map((row, index) => (
            <CategoryRow key={row.category} row={row} first={index === 0} onPress={() => openCategory(row.category)} />
          ))}
        </Card>
      ) : null}

      {isMonth ? (
        <Card
          title={t.insights.budget}
          action={hasBudget ? { label: t.insights.edit, onPress: openBudget } : undefined}
        >
          {hasBudget ? (
            budgetLines.map((line) => <BudgetProgressRow key={line.key} line={line} />)
          ) : (
            <>
              <Text style={styles.budgetIntro}>{t.insights.budgetIntro}</Text>
              <Button title={t.insights.setBudget} variant="secondary" onPress={openBudget} />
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
  const t = useT();
  const previousName = formatMonthShort(shiftMonth(month, -1));
  if (comparison.changePercent === null) {
    return <Text style={styles.comparison}>{t.insights.nothingToCompare(previousName)}</Text>;
  }
  const up = comparison.changePercent > 0;
  const same = comparison.changePercent === 0;
  const color = same ? colors.textMuted : up ? colors.danger : colors.primaryLight;
  return (
    <View style={styles.comparisonRow}>
      <Ionicons name={same ? 'remove' : up ? 'trending-up' : 'trending-down'} size={16} color={color} />
      <Text style={[styles.comparisonText, { color }]}>
        {same
          ? t.insights.sameAs(previousName)
          : (up ? t.insights.more : t.insights.less)(
              Math.abs(comparison.changePercent),
              previousName,
              formatCurrency(comparison.previous),
            )}
      </Text>
    </View>
  );
}

interface CategoryRowProps {
  row: CategoryTotal;
  first: boolean;
  budgetStatus?: BudgetStatus;
  onPress: () => void;
}

/** A breakdown row is also a link: tap it to see the transactions behind the number. */
function CategoryRow({ row, first, budgetStatus, onPress }: CategoryRowProps) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.categoryRow, !first && styles.categoryDivider, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={t.insights.rowLabel(row.label, row.count, formatCurrency(row.total))}
    >
      <View style={styles.categoryHeader}>
        <View style={[styles.dot, { backgroundColor: row.color }]} />
        <Text style={styles.categoryLabel} numberOfLines={1}>
          {row.label} <Text style={styles.categoryCount}>· {row.count}</Text>
        </Text>
        {budgetStatus === 'over' ? <Text style={styles.overTag}>{t.insights.overBudget}</Text> : null}
        <Text style={styles.categoryAmount}>{formatCurrency(row.total)}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${row.percent}%`, backgroundColor: row.color }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Screen pads 16 on top; the spec's 26 below the status bar is the other 10.
  top: { paddingTop: layout.screenTop - spacing.md },
  tiles: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.block },
  comparison: { fontSize: 12.5, fontWeight: '600', color: colors.textMuted, marginBottom: layout.block },
  comparisonRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: layout.block },
  comparisonText: { fontSize: 12.5, fontWeight: '600', flexShrink: 1 },
  // ----- 8.12 chart card -----
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    marginBottom: layout.block,
    ...shadow.card,
  },
  chartHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
  chartTitle: { ...type.cardTitle, flex: 1, color: colors.text },
  chartMeta: { ...type.label, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  // ----- 8.13 primary button -----
  reports: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 54,
    paddingHorizontal: 18,
    borderRadius: radius.tileL,
    backgroundColor: colors.hero,
    marginBottom: layout.block,
  },
  reportsPressed: { backgroundColor: colors.heroPressed },
  review: { alignSelf: 'center', marginTop: -spacing.sm, marginBottom: layout.block },
  reportsText: { ...type.button, color: colors.white },
  // Ionicons has no arrow-up-right; the up arrow turned 45° is the same glyph.
  reportsArrow: { transform: [{ rotate: '45deg' }] },
  budgetIntro: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.md, lineHeight: 20 },
  // ----- breakdown rows: the -16 margins let the pressed tint reach the card's edges -----
  categoryRow: { paddingVertical: 10, marginHorizontal: -spacing.md, paddingHorizontal: spacing.md },
  categoryDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowPressed: { backgroundColor: colors.pressed },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 8 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  categoryLabel: { ...type.listTitle, flex: 1, color: colors.text },
  categoryCount: { color: colors.textMuted, fontWeight: '400' },
  overTag: { fontSize: 11, fontWeight: '800', color: colors.danger },
  categoryAmount: { ...type.listAmount, color: colors.text },
  track: { height: 6, borderRadius: radius.full, backgroundColor: chart.track, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
