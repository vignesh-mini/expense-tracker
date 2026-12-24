import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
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
import { colors, layout, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDateShort, formatMonth, monthKey, shiftMonth, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { selectMonthReview } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'MonthReview'>;

/**
 * One month, read top to bottom (lesson 42): what living cost and how that
 * compares with the month before, the cash flow, a few highlights, where the
 * money went and whether the budget held. Every number comes from
 * selectMonthReview; the screen only picks words. The arrows move the month in
 * the route params, so Back still leaves the screen in one tap.
 */
export function MonthReviewScreen({ route, navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const month = route.params?.month ?? shiftMonth(monthKey(today), -1);
  const review = useAppSelector((state) => selectMonthReview(state, month, today));
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const loading = useAppSelector(selectExpensesLoading);
  const canGoNext = month < monthKey(today);
  const previousName = formatMonth(review.previousMonth);

  const header = (
    <View style={styles.switcher}>
      <MonthArrow
        icon="chevron-back"
        label={t.review.previous}
        onPress={() => navigation.setParams({ month: shiftMonth(month, -1) })}
      />
      <Text style={styles.monthName} numberOfLines={1}>
        {formatMonth(month)}
      </Text>
      <MonthArrow
        icon="chevron-forward"
        label={t.review.next}
        disabled={!canGoNext}
        onPress={() => navigation.setParams({ month: shiftMonth(month, 1) })}
      />
    </View>
  );

  // First load (lesson 26): the layout in grey, never a month of zeros.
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
        <EmptyState
          icon="calendar-outline"
          title={t.review.emptyTitle(formatMonth(month))}
          message={t.review.emptyMessage}
        />
      </Screen>
    );
  }

  const { flow, spentChange, spentChangePercent } = review;
  const change =
    spentChange === 0
      ? t.review.sameAs(previousName)
      : (spentChange < 0
          ? t.review.lessThan(formatCurrency(-spentChange), previousName)
          : t.review.moreThan(formatCurrency(spentChange), previousName)) +
        (spentChangePercent !== null ? t.review.percent(spentChangePercent) : '');
  const kept =
    flow.savingsRate === null
      ? t.review.noIncome
      : flow.savingsRate < 0
        ? t.review.overspent
        : t.review.kept(flow.savingsRate);

  return (
    <Screen scroll edges={['bottom']}>
      {header}

      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.review.spent}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(flow.spent)}
        </Text>
        <Text style={styles.heroMeta}>{change}</Text>
        <Text style={styles.heroMeta}>{review.complete ? kept : t.review.running(review.days)}</Text>
      </PrimaryGradient>

      <CashFlowCard flow={flow} onAddIncome={() => navigation.navigate('AddEditExpense', { kind: 'income' })} />

      <View style={styles.tiles}>
        <StatTile label={t.review.dailyAverage} value={formatCurrency(review.dailyAverage)} tint="lavender" />
        <StatTile
          label={t.review.noSpendDays}
          value={t.review.noSpendValue(review.noSpendDays, review.days)}
          tint="mint"
        />
      </View>

      <Card title={t.review.highlights}>
        {review.rise ? (
          <ListRow
            first
            icon="trending-up-outline"
            color={colors.danger}
            title={t.review.rise}
            caption={`${review.rise.label} · ${t.review.fromTo(formatCurrency(review.rise.previous), formatCurrency(review.rise.total))}`}
            value={`+${formatCurrency(review.rise.change)}`}
            valueTone="danger"
          />
        ) : null}
        {review.drop ? (
          <ListRow
            first={!review.rise}
            icon="trending-down-outline"
            color={colors.primaryLight}
            title={t.review.drop}
            caption={`${review.drop.label} · ${t.review.fromTo(formatCurrency(review.drop.previous), formatCurrency(review.drop.total))}`}
            value={`−${formatCurrency(-review.drop.change)}`}
            valueTone="in"
          />
        ) : null}
        {review.biggest ? (
          <ListRow
            first={!review.rise && !review.drop}
            icon="flame-outline"
            color={colors.warning}
            title={t.review.biggest}
            caption={`${review.biggest.title} · ${formatDateShort(review.biggest.date, today)}`}
            value={formatCurrency(review.biggest.amount)}
            onPress={() => review.biggest && navigation.navigate('AddEditExpense', { expenseId: review.biggest.id })}
          />
        ) : null}
        <ListRow
          first={!review.rise && !review.drop && !review.biggest}
          icon="receipt-outline"
          color={colors.textMuted}
          title={t.review.entries}
          value={String(review.entries)}
        />
      </Card>

      {review.categories.length > 0 ? (
        <Card title={t.review.whereItWent}>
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
                caption={row.previous > 0 ? t.review.lastMonth(formatCurrency(row.previous)) : t.review.newThisMonth}
                value={formatCurrency(row.total)}
                onPress={() => navigation.navigate('CategoryExpenses', { category: row.category, period: month })}
              />
            );
          })}
        </Card>
      ) : null}

      <Card title={t.review.budget}>
        {review.budget ? (
          <>
            <Text style={styles.budgetLine}>{t.review.within(review.budget.within, review.budget.total)}</Text>
            {review.budget.over.map((line) => (
              <View key={line.key} style={styles.overRow}>
                <View style={[styles.dot, { backgroundColor: line.color }]} />
                <Text style={styles.overLabel} numberOfLines={1}>
                  {line.label}
                </Text>
                <Text style={styles.overValue}>{t.review.overBy(formatCurrency(-line.remaining))}</Text>
              </View>
            ))}
            <Text style={styles.note}>{t.review.budgetNote}</Text>
          </>
        ) : (
          <>
            <Text style={styles.note}>{t.review.noBudget}</Text>
            <Button
              title={t.review.setBudget}
              icon="pie-chart-outline"
              iconPosition="left"
              size="sm"
              variant="secondary"
              onPress={() => navigation.navigate('Budget')}
              style={styles.budgetButton}
            />
          </>
        )}
      </Card>
    </Screen>
  );
}

function MonthArrow({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.arrow, disabled && styles.arrowDisabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
  monthName: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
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
  budgetLine: { fontSize: typography.body, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  overRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  overLabel: { flex: 1, fontSize: typography.small, color: colors.text },
  overValue: { fontSize: typography.small, fontWeight: '700', color: colors.danger },
  note: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.xs },
  budgetButton: { alignSelf: 'flex-start', marginTop: spacing.md },
});
