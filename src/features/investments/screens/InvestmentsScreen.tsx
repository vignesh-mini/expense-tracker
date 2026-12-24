import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectHoldingsLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, typography } from '@/theme';
import { formatCurrency, formatCurrencyShort, formatSignedCurrency, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import type { HoldingSummary } from '../math';
import { selectHoldingSummaries, selectPortfolio } from '../selectors';
import { HOLDING_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Investments'>;

/**
 * Investments (lesson 54): what the open holdings are worth, what went in and
 * the gain, the mix by type, each holding, and the sold or matured ones at the
 * bottom. Numbers come from math.ts through selectPortfolio; Add is in the header.
 */
export function InvestmentsScreen({ navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const summaries = useAppSelector((state) => selectHoldingSummaries(state, today));
  const total = useAppSelector((state) => selectPortfolio(state, today));
  const loading = useAppSelector(selectHoldingsLoading);
  const closed = summaries.filter((summary) => summary.holding.closed);
  const open = (id: string) => navigation.navigate('AddEditHolding', { holdingId: id });

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title={t.common.add}
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel={t.investments.add}
          onPress={() => navigation.navigate('AddEditHolding')}
        />
      ),
    });
  }, [navigation, t]);

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonHero />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  if (summaries.length === 0) {
    return (
      <Screen scroll edges={['bottom']}>
        <Text style={styles.intro}>{t.investments.intro}</Text>
        <EmptyState icon="trending-up-outline" title={t.investments.emptyTitle} message={t.investments.emptyMessage} />
        <Button
          title={t.investments.add}
          icon="add"
          iconPosition="left"
          size="sm"
          onPress={() => navigation.navigate('AddEditHolding')}
          style={styles.emptyAdd}
        />
      </Screen>
    );
  }

  const gainText =
    formatSignedCurrency(total.gain, total.gain < 0 ? 'out' : 'in') +
    (total.gainPercent !== null ? t.investments.percent(total.gainPercent) : '');

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.investments.heroLabel}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(total.value)}
        </Text>
        <Text style={styles.heroMeta}>{t.investments.heroMeta(formatCurrency(total.invested), gainText)}</Text>
        {total.allocation.length > 1 ? (
          <View style={styles.mixBar}>
            {total.allocation.map((slice) => (
              <View
                key={slice.type}
                style={{ flex: Math.max(slice.percent, 1), backgroundColor: HOLDING_TYPE_META[slice.type].color }}
              />
            ))}
          </View>
        ) : null}
      </PrimaryGradient>

      {total.staleCount > 0 ? (
        <View style={styles.warn}>
          <Text style={styles.warnText}>{t.investments.staleNote(total.staleCount)}</Text>
        </View>
      ) : null}

      {total.allocation.length > 1 ? (
        <Card title={t.investments.mix}>
          {total.allocation.map((slice, index) => (
            <ListRow
              key={slice.type}
              first={index === 0}
              icon={HOLDING_TYPE_META[slice.type].icon}
              color={HOLDING_TYPE_META[slice.type].color}
              title={t.investments.types[slice.type]}
              caption={`${slice.percent}%`}
              progress={{ percent: slice.percent, color: HOLDING_TYPE_META[slice.type].color }}
              value={formatCurrencyShort(slice.value)}
            />
          ))}
        </Card>
      ) : null}

      {total.holdings.length > 0 ? (
        <Card title={t.investments.holdings}>
          {total.holdings.map((summary, index) => (
            <HoldingRow
              key={summary.holding.id}
              summary={summary}
              first={index === 0}
              onPress={() => open(summary.holding.id)}
            />
          ))}
        </Card>
      ) : null}

      {closed.length > 0 ? (
        <Card title={t.investments.closedTitle}>
          {closed.map((summary, index) => (
            <HoldingRow
              key={summary.holding.id}
              summary={summary}
              first={index === 0}
              dim
              onPress={() => open(summary.holding.id)}
            />
          ))}
        </Card>
      ) : null}

      <Text style={styles.note}>{t.investments.netWorthNote}</Text>
    </Screen>
  );
}

function HoldingRow({
  summary,
  first,
  dim,
  onPress,
}: {
  summary: HoldingSummary;
  first: boolean;
  dim?: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const meta = HOLDING_TYPE_META[summary.holding.type];
  return (
    <ListRow
      icon={meta.icon}
      color={meta.color}
      title={summary.holding.name}
      caption={t.investments.rowCaption(
        t.investments.types[summary.holding.type],
        formatCurrencyShort(summary.invested),
      )}
      badge={summary.stale ? { label: t.investments.stale, tint: 'sand' } : undefined}
      value={formatCurrency(summary.value)}
      valueNote={summary.gainPercent !== null ? `${summary.gain < 0 ? '' : '+'}${summary.gainPercent}%` : undefined}
      valueTone={summary.gain < 0 ? 'danger' : 'default'}
      first={first}
      dim={dim}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  emptyAdd: { alignSelf: 'center' },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  mixBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
    marginTop: spacing.md,
    gap: 2,
  },
  warn: { borderRadius: radius.tile, backgroundColor: tints.sand.fill, padding: spacing.md, marginBottom: 14 },
  warnText: { fontSize: typography.small, fontWeight: '600', color: tints.sand.text },
  note: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
});
