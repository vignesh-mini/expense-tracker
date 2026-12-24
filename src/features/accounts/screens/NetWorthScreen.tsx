import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectAccountsLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { BarChartPoint } from '@/components/charts/BarChart';
import { LineChart } from '@/components/charts/LineChart';
import { selectNetWorthHistory } from '@/features/loans/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, layout, radius, shadow, spacing, typography, type } from '@/theme';
import {
  formatCurrency,
  formatCurrencyShort,
  formatMonth,
  formatMonthShort,
  formatSignedCurrency,
  todayISO,
} from '@/utils/format';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'NetWorth'>;

type Range = 'year' | 'all';

/**
 * Net worth over time (lesson 45): today's number with its change over the
 * range, a line through every month end, and the months as rows. Every point
 * is worked out again from the entries and loans (netWorthHistory.ts); the
 * last one is Home's net worth.
 */
export function NetWorthScreen(_props: Props) {
  const t = useT();
  const today = todayISO();
  const [range, setRange] = useState<Range>('year');
  const points = useAppSelector((state) => selectNetWorthHistory(state, today, range === 'year' ? 12 : null));
  const loading = useAppSelector(selectAccountsLoading);
  const [selected, setSelected] = useState<BarChartPoint | null>(null);

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonHero />
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  if (points.length === 0) {
    return (
      <Screen scroll edges={['bottom']}>
        <EmptyState
          icon="trending-up-outline"
          title={t.netWorthScreen.emptyTitle}
          message={t.netWorthScreen.emptyMessage}
        />
      </Screen>
    );
  }

  const first = points[0];
  const last = points[points.length - 1];
  const change = last.netWorth - first.netWorth;
  // A label on every month up to 6, then every other one, so 12 short names never collide.
  const every = points.length > 6 ? 2 : 1;
  const chartData: BarChartPoint[] = points.map((point, index) => ({
    key: point.month,
    label: (points.length - 1 - index) % every === 0 ? formatMonthShort(point.month) : null,
    title: formatMonth(point.month),
    value: point.netWorth,
  }));

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.netWorthScreen.now}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(last.netWorth)}
        </Text>
        {points.length > 1 ? (
          <Text style={styles.heroMeta}>
            {t.netWorthScreen.change(formatSignedCurrency(change, change < 0 ? 'out' : 'in'), points.length - 1)}
          </Text>
        ) : null}
      </PrimaryGradient>

      <View style={styles.range}>
        <Segmented
          options={[
            { key: 'year', label: t.netWorthScreen.range.year },
            { key: 'all', label: t.netWorthScreen.range.all },
          ]}
          value={range}
          onChange={(next) => {
            setRange(next);
            setSelected(null); // the tapped month may not be in the new range
          }}
        />
      </View>

      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>{t.netWorthScreen.chartTitle}</Text>
          <Text style={styles.chartMeta} numberOfLines={1}>
            {selected ? `${selected.title} · ${formatCurrency(selected.value)}` : t.netWorthScreen.tapHint}
          </Text>
        </View>
        <LineChart
          key={range}
          data={chartData}
          onSelect={setSelected}
          accessibilityLabel={t.netWorthScreen.chartLabel(
            formatMonth(first.month),
            formatMonth(last.month),
            formatCurrencyShort(first.netWorth),
            formatCurrencyShort(last.netWorth),
          )}
        />
      </View>

      <Card title={t.netWorthScreen.monthEnds}>
        {[...points].reverse().map((point, index) => {
          const debts = point.owed - point.lent;
          return (
            <ListRow
              key={point.month}
              first={index === 0}
              icon="calendar-clear-outline"
              color={colors.textMuted}
              title={formatMonth(point.month)}
              caption={
                point.owed > 0 || point.lent > 0
                  ? t.netWorthScreen.caption(
                      formatCurrencyShort(point.accounts),
                      formatSignedCurrency(debts, debts > 0 ? 'out' : 'in'),
                    )
                  : t.netWorthScreen.captionNoLoans(formatCurrencyShort(point.accounts))
              }
              value={formatCurrency(point.netWorth)}
              valueTone={point.netWorth < 0 ? 'danger' : 'default'}
              valueNote={
                point.change !== null && point.change !== 0
                  ? formatSignedCurrency(point.change, point.change < 0 ? 'out' : 'in')
                  : undefined
              }
            />
          );
        })}
      </Card>

      <Text style={styles.note}>{t.netWorthScreen.note}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  range: { marginBottom: 14 },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: 12,
    marginBottom: layout.block,
    ...shadow.card,
  },
  chartHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  chartTitle: { ...type.cardTitle, color: colors.text, flex: 1 },
  chartMeta: { ...type.caption, color: colors.textMuted, flexShrink: 1 },
  note: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
});
