import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectAccountsLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, typography, type TintName } from '@/theme';
import { formatCurrency, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { EMERGENCY_TARGETS, type EmergencyStatus, type EmergencyTarget } from '../emergencyFund';
import { emergencyTargetSet } from '../emergencySlice';
import { selectEmergencyFund } from '../selectors';
import { ACCOUNT_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'EmergencyFund'>;

const STATUS_TINT: Record<EmergencyStatus, TintName> = { low: 'peach', building: 'sand', ready: 'mint' };

/**
 * The emergency fund meter (lesson 50): how many months of living the money
 * you can reach would cover, a bar towards the target you pick (3, 6 or 12
 * months), what is missing, and which accounts count. Every number comes from
 * emergencyFund.ts through selectEmergencyFund.
 */
export function EmergencyFundScreen({ navigation }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const fund = useAppSelector((state) => selectEmergencyFund(state, todayISO()));
  const loading = useAppSelector(selectAccountsLoading);

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonHero />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  const percent = fund.monthsCovered !== null ? Math.min(100, Math.round((fund.monthsCovered / fund.target) * 100)) : 0;
  const statusText =
    fund.status === 'low'
      ? t.emergency.status.low
      : fund.status === 'building'
        ? t.emergency.status.building(formatCurrency(fund.shortBy ?? 0), fund.target)
        : fund.status === 'ready'
          ? t.emergency.status.ready(fund.target)
          : null;

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.emergency.heroLabel}</Text>
        {fund.monthsCovered !== null && fund.monthly !== null ? (
          <>
            <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
              {t.emergency.months(fund.monthsCovered)}
            </Text>
            <Text style={styles.heroMeta}>
              {t.emergency.heroMeta(formatCurrency(fund.liquid), formatCurrency(fund.monthly))}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
          </>
        ) : (
          <Text style={styles.heroMeta}>{t.emergency.noMonthly}</Text>
        )}
      </PrimaryGradient>

      <Text style={styles.label}>{t.emergency.target}</Text>
      <View style={styles.targets}>
        <Segmented
          options={EMERGENCY_TARGETS.map((n) => ({ key: String(n), label: t.emergency.targetOption(n) }))}
          value={String(fund.target)}
          onChange={(key) => dispatch(emergencyTargetSet(Number(key) as EmergencyTarget))}
        />
      </View>

      {fund.status && statusText ? (
        <View style={[styles.status, { backgroundColor: tints[STATUS_TINT[fund.status]].fill }]}>
          <Text style={[styles.statusText, { color: tints[STATUS_TINT[fund.status]].text }]}>{statusText}</Text>
        </View>
      ) : null}

      <Card title={t.emergency.counted}>
        {fund.accounts.map((row, index) => {
          const meta = ACCOUNT_TYPE_META[row.account.type];
          return (
            <ListRow
              key={row.account.id}
              first={index === 0}
              icon={meta.icon}
              color={meta.color}
              title={row.account.name}
              caption={t.accountTypes[row.account.type]}
              value={formatCurrency(row.balance)}
              valueTone={row.balance < 0 ? 'danger' : 'default'}
              onPress={() => navigation.navigate('AddEditAccount', { accountId: row.account.id })}
            />
          );
        })}
        <Text style={styles.note}>{t.emergency.countedNote}</Text>
      </Card>

      {fund.monthsAveraged > 0 ? <Text style={styles.note}>{t.emergency.averaged(fund.monthsAveraged)}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.white },
  label: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted, marginBottom: spacing.sm },
  targets: { marginBottom: 14 },
  status: {
    borderRadius: radius.tile,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    marginBottom: 14,
  },
  statusText: { fontSize: typography.small, fontWeight: '700' },
  note: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
});
