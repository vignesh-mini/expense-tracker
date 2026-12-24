import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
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
import { StatTile } from '@/features/dashboard/components/StatTile';
import type { RootStackParamList } from '@/navigation/types';
import { colors, layout, radius, shadow, spacing, tints, type, typography } from '@/theme';
import { formatCurrency, formatDateShort, formatMonth, formatMonthShort, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { FUEL_MONTHS } from '../fuel';
import { selectFuelByMonth, selectFuelVehicles } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Fuel'>;

/**
 * The fuel log (lesson 52): cost per km and mileage for one vehicle at a time,
 * the fuel spend of the last months, and every fill with the km since the one
 * before. Numbers come from fuel.ts through the selectors; nothing is summed here.
 */
export function FuelScreen({ navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const vehicles = useAppSelector(selectFuelVehicles);
  const months = useAppSelector((state) => selectFuelByMonth(state, today));
  const loading = useAppSelector(selectExpensesLoading);
  const [picked, setPicked] = useState<string | null>(null);
  // The picked vehicle, or the one filled most recently (a deleted pick falls back too).
  const vehicle = vehicles.find((item) => item.key === picked) ?? vehicles[0];

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonHero />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  const chartData = months.map((point) => ({
    key: point.month,
    label: formatMonthShort(point.month),
    title: formatMonth(point.month),
    value: point.total,
  }));

  return (
    <Screen scroll edges={['bottom']}>
      {vehicles.length > 1 ? (
        <View style={styles.vehicles}>
          {vehicles.map((item) => {
            const selected = item.key === vehicle?.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setPicked(item.key)}
                style={[styles.chip, selected && styles.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.chipText, selected && styles.chipTextOn]}>{item.name || t.fuel.myVehicle}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {!vehicle ? (
        <EmptyState icon="speedometer-outline" title={t.fuel.emptyTitle} message={t.fuel.emptyMessage} />
      ) : (
        <>
          <PrimaryGradient style={styles.hero}>
            <Text style={styles.heroLabel}>
              {vehicle.name ? `${vehicle.name} · ` : ''}
              {t.fuel.heroLabel}
            </Text>
            {vehicle.costPerKm !== null ? (
              <>
                <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
                  {t.fuel.perKm(formatCurrency(vehicle.costPerKm))}
                </Text>
                <Text style={styles.heroMeta}>{t.fuel.heroMeta(vehicle.km.toLocaleString('en-IN'))}</Text>
              </>
            ) : (
              <Text style={styles.heroMeta}>{t.fuel.noRate}</Text>
            )}
          </PrimaryGradient>

          <View style={styles.tiles}>
            <StatTile
              label={t.fuel.mileage}
              value={vehicle.kmPerLitre !== null ? t.fuel.kmpl(vehicle.kmPerLitre) : '—'}
              tint="mint"
            />
            <StatTile
              label={t.fuel.pricePerLitre}
              value={vehicle.pricePerLitre !== null ? t.fuel.perLitre(formatCurrency(vehicle.pricePerLitre)) : '—'}
              tint="lavender"
            />
          </View>

          {vehicle.skipped > 0 ? (
            <View style={styles.warn}>
              <Text style={styles.warnText}>{t.fuel.skipped(vehicle.skipped)}</Text>
            </View>
          ) : null}
        </>
      )}

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>{t.fuel.byMonth}</Text>
        <BarChart data={chartData} accessibilityLabel={t.fuel.chartLabel(FUEL_MONTHS)} />
      </View>

      {vehicle ? (
        <Card title={t.fuel.fills}>
          {[...vehicle.fills].reverse().map((fill, index) => (
            <ListRow
              key={fill.transaction.id}
              first={index === 0}
              icon="water-outline"
              color={tints.sky.text}
              tint={tints.sky.fill}
              title={formatDateShort(fill.transaction.date, today)}
              caption={`${t.fuel.fillCaption(fill.odometer.toLocaleString('en-IN'), fill.litres !== null ? String(fill.litres) : null)} · ${
                fill.km !== null ? t.fuel.since(fill.km, fill.kmPerLitre) : t.fuel.first
              }`}
              value={formatCurrency(fill.transaction.amount)}
              onPress={() => navigation.navigate('AddEditExpense', { expenseId: fill.transaction.id })}
            />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  vehicles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: 14 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: typography.small, fontWeight: '700', color: colors.text },
  chipTextOn: { color: colors.white },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  tiles: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.block },
  warn: {
    borderRadius: radius.tile,
    backgroundColor: tints.sand.fill,
    padding: spacing.md,
    marginBottom: layout.block,
  },
  warnText: { fontSize: typography.small, fontWeight: '600', color: tints.sand.text },
  chartCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  chartTitle: { ...type.cardTitle, color: colors.text, marginBottom: spacing.sm },
});
