import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { BarChart } from '@/components/charts/BarChart';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { CashFlowCard } from '@/features/dashboard/components/CashFlowCard';
import { StatTile } from '@/features/dashboard/components/StatTile';
import { categoryFill } from '@/features/expenses/categories';
import type { RootStackParamList } from '@/navigation/types';
import { colors, layout, radius, shadow, spacing, type, typography } from '@/theme';
import {
  formatCurrency,
  formatDateShort,
  formatMonth,
  formatMonthShort,
  formatSignedCurrency,
  todayISO,
} from '@/utils/format';
import { useT } from '@/i18n';
import { selectYearReview } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'YearReview'>;

/**
 * A whole year, read top to bottom (lesson 53): what living cost and the change
 * from the year before, the cash flow, the months that stood out, spending by
 * month, where it went and how net worth moved. Every number comes from
 * selectYearReview; the screen only picks words.
 */
export function YearReviewScreen({ route, navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const thisYear = today.slice(0, 4);
  const year = route.params?.year ?? String(Number(thisYear) - 1);
  const review = useAppSelector((state) => selectYearReview(state, year, today));
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const loading = useAppSelector(selectExpensesLoading);
  const previousYear = String(Number(year) - 1);
  const canGoNext = year < thisYear;

  const header = (
    <View style={styles.switcher}>
      <Pressable
        onPress={() => navigation.setParams({ year: previousYear })}
        style={styles.arrow}
        accessibilityRole="button"
        accessibilityLabel={t.yearReview.previous}
      >
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.yearName}>{year}</Text>
      <Pressable
        onPress={() => navigation.setParams({ year: String(Number(year) + 1) })}
        disabled={!canGoNext}
        style={[styles.arrow, !canGoNext && styles.arrowDisabled]}
        accessibilityRole="button"
        accessibilityLabel={t.yearReview.next}
        accessibilityState={{ disabled: !canGoNext }}
      >
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </Pressable>
    </View>
  );

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        {header}
        <SkeletonHero />
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  if (review.entries === 0) {
    return (
      <Screen scroll edges={['bottom']}>
        {header}
        <EmptyState icon="calendar-outline" title={t.yearReview.emptyTitle(year)} message={t.yearReview.emptyMessage} />
      </Screen>
    );
  }

  const { flow, spentChange, spentChangePercent } = review;
  const change =
    spentChange === 0
      ? t.review.sameAs(previousYear)
      : (spentChange < 0
          ? t.review.lessThan(formatCurrency(-spentChange), previousYear)
          : t.review.moreThan(formatCurrency(spentChange), previousYear)) +
        (spentChangePercent !== null ? t.review.percent(spentChangePercent) : '');
  const kept =
    flow.savingsRate === null
      ? t.review.noIncome
      : flow.savingsRate < 0
        ? t.review.overspent
        : t.review.kept(flow.savingsRate);
  const chartData = review.months.map((row) => ({
    key: row.month,
    label: formatMonthShort(row.month).charAt(0),
    title: formatMonth(row.month),
    value: row.spent,
  }));

  return (
    <Screen scroll edges={['bottom']}>
      {header}

      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.review.spent}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(flow.spent)}
        </Text>
        <Text style={styles.heroMeta}>{change}</Text>
        <Text style={styles.heroMeta}>{review.complete ? kept : t.yearReview.running(review.days)}</Text>
      </PrimaryGradient>

      <CashFlowCard flow={flow} onAddIncome={() => navigation.navigate('AddEditExpense', { kind: 'income' })} />

      <View style={styles.tiles}>
        <StatTile
          label={t.yearReview.noSpendDays}
          value={t.review.noSpendValue(review.noSpendDays, review.days)}
          tint="mint"
        />
        <StatTile label={t.yearReview.entries} value={String(review.entries)} tint="lavender" />
      </View>

      <Card title={t.yearReview.highlights}>
        {[
          review.costliest && {
            key: 'costliest',
            icon: 'trending-up-outline' as const,
            color: colors.danger,
            title: t.yearReview.costliest,
            caption: formatMonth(review.costliest.month),
            value: formatCurrency(review.costliest.spent),
          },
          review.lightest && {
            key: 'lightest',
            icon: 'trending-down-outline' as const,
            color: colors.primaryLight,
            title: t.yearReview.lightest,
            caption: formatMonth(review.lightest.month),
            value: formatCurrency(review.lightest.spent),
          },
          review.bestSaver && {
            key: 'saver',
            icon: 'leaf-outline' as const,
            color: colors.primaryLight,
            title: t.yearReview.bestSaver,
            caption: formatMonth(review.bestSaver.month),
            value: t.yearReview.keptRate(review.bestSaver.savingsRate ?? 0),
          },
          review.biggest && {
            key: 'biggest',
            icon: 'flame-outline' as const,
            color: colors.warning,
            title: t.yearReview.biggest,
            caption: `${review.biggest.title} · ${formatDateShort(review.biggest.date, today)}`,
            value: formatCurrency(review.biggest.amount),
          },
          review.netWorth && {
            key: 'netWorth',
            icon: 'stats-chart-outline' as const,
            color: review.netWorth.change < 0 ? colors.danger : colors.primaryLight,
            title: t.yearReview.netWorth,
            caption: t.yearReview.netWorthCaption(
              formatCurrency(review.netWorth.start),
              formatCurrency(review.netWorth.end),
            ),
            value: formatSignedCurrency(review.netWorth.change, review.netWorth.change < 0 ? 'out' : 'in'),
          },
        ]
          .filter((row): row is NonNullable<typeof row> => Boolean(row))
          .map((row, index) => (
            <ListRow
              key={row.key}
              first={index === 0}
              icon={row.icon}
              color={row.color}
              title={row.title}
              caption={row.caption}
              value={row.value}
            />
          ))}
      </Card>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>{t.yearReview.byMonth}</Text>
        <BarChart data={chartData} accessibilityLabel={t.yearReview.chartLabel(year)} />
      </View>

      {review.categories.length > 0 ? (
        <Card title={t.yearReview.whereItWent}>
          {review.categories.map((row, index) => {
            const meta = getCategoryMeta(metaMap, row.category);
            return (
              <ListRow
                key={row.category}
                first={index === 0}
                icon={meta.icon}
                color={meta.color}
                tint={categoryFill(meta)}
                title={row.label}
                caption={
                  row.previous > 0 ? t.yearReview.lastYear(formatCurrency(row.previous)) : t.yearReview.newThisYear
                }
                value={formatCurrency(row.total)}
                onPress={() => navigation.navigate('CategoryExpenses', { category: row.category, period: year })}
              />
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
  yearName: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.35 },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  tiles: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.block },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  chartTitle: { ...type.cardTitle, color: colors.text, marginBottom: spacing.sm },
});
