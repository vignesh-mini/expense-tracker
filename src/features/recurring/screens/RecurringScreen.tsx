import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectRecurringLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import { getCategoryMeta, selectCategoryMetaMap, type CategoryMetaMap } from '@/features/categories/selectors';
import { categoryFill } from '@/features/expenses/categories';
import type { RootStackParamList } from '@/navigation/types';
import {
  getNotificationPermissionStatus,
  openNotificationSettings,
  type NotificationPermissionStatus,
} from '@/services/notifications';
import { colors, radius, spacing, tints, typography } from '@/theme';
import { formatDate, formatSignedCurrency, todayISO } from '@/utils/format';
import { selectRecurringRules } from '../recurringSlice';
import { nextDueOnOrAfter } from '../schedule';
import { FREQUENCY_LABEL, type RecurringRule } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Recurring'>;

/** Every rule, soonest due first; paused and ended rules sink to the bottom. */
export function RecurringScreen({ navigation }: Props) {
  const rules = useAppSelector(selectRecurringRules);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const today = todayISO();

  const sorted = [...rules].sort((a, b) => {
    const dueA = a.paused ? '9999' : (nextDueOnOrAfter(a, today) ?? '9998');
    const dueB = b.paused ? '9999' : (nextDueOnOrAfter(b, today) ?? '9998');
    return dueA.localeCompare(dueB);
  });

  // Audit H4: the notification permission is the PHONE's state, not ours, so it lives in local
  // state rather than Redux, and it changes behind the app's back in Settings. Re-read it every
  // time this screen gains focus, which is exactly when the user returns from flipping the
  // switch, so the strip below goes away on its own. It starts as "granted" so nothing flashes
  // before the first read lands.
  const [permission, setPermission] = useState<NotificationPermissionStatus>('granted');
  useFocusEffect(
    useCallback(() => {
      let stale = false; // focus left before the read came back: keep whatever we had
      void getNotificationPermissionStatus().then((status) => {
        if (!stale) setPermission(status);
      });
      return () => {
        stale = true;
      };
    }, []),
  );
  // Every active rule reminds (0 = on the day); only a list of paused rules has nothing to lose.
  const remindersOff = permission === 'denied' && rules.some((rule) => !rule.paused);

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
  const loading = useAppSelector(selectRecurringLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        A rule adds its transaction on every due date and reminds you a few days before. Paused rules do neither.
      </Text>

      {remindersOff ? (
        // The sand tint, like every "needs your attention but nothing is broken" note in the app.
        <View style={styles.notice} accessibilityRole="alert">
          <Ionicons name="notifications-off-outline" size={20} color={tints.sand.text} />
          <Text style={styles.noticeText}>Notifications are off, reminders will not show</Text>
          <Pressable
            onPress={() => void openNotificationSettings()}
            style={styles.noticeLink}
            // a 44px target (audit M17) without making the strip taller
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            accessibilityRole="link"
          >
            <Text style={styles.noticeLinkText}>Open settings</Text>
          </Pressable>
        </View>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          icon="repeat-outline"
          title="No recurring rules"
          message="Rent, salary, EMIs, subscriptions: add them once and the app enters them for you."
        />
      ) : (
        sorted.map((rule) => (
          <RuleRow
            key={rule.id}
            rule={rule}
            metaMap={metaMap}
            today={today}
            onPress={() => navigation.navigate('AddEditRecurring', { ruleId: rule.id })}
          />
        ))
      )}

      <Button title="Add rule" icon="add" onPress={() => navigation.navigate('AddEditRecurring')} style={styles.add} />
    </Screen>
  );
}

function RuleRow({
  rule,
  metaMap,
  today,
  onPress,
}: {
  rule: RecurringRule;
  metaMap: CategoryMetaMap;
  today: string;
  onPress: () => void;
}) {
  const meta = getCategoryMeta(metaMap, rule.category);
  const next = rule.paused ? null : nextDueOnOrAfter(rule, today);
  const status = rule.paused ? 'Paused' : next ? `next ${formatDate(next)}` : 'Ended';

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, rule.paused && styles.rowPaused]}
      accessibilityRole="button"
      accessibilityLabel={`${rule.title}, ${FREQUENCY_LABEL[rule.frequency]}, ${status}`}
    >
      <IconTile icon={meta.icon} color={meta.color} tint={categoryFill(meta)} size={40} iconSize={21} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {rule.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {FREQUENCY_LABEL[rule.frequency]}
          {rule.mode === 'manual' ? ' · remind only' : ''} · {status}
        </Text>
      </View>
      <Text style={[styles.amount, rule.kind === 'income' && styles.income]}>
        {/* Same direction marks as every list (lesson 27): +₹ in, −₹ out, plain for a transfer. */}
        {formatSignedCurrency(rule.amount, rule.kind === 'income' ? 'in' : rule.kind === 'transfer' ? 'none' : 'out')}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.tile,
    backgroundColor: tints.sand.fill,
    marginBottom: spacing.md,
  },
  noticeText: { flex: 1, fontSize: typography.small, fontWeight: '700', color: tints.sand.text },
  noticeLink: { minHeight: 20, justifyContent: 'center' },
  noticeLinkText: {
    fontSize: typography.small,
    fontWeight: '800',
    color: tints.sand.text,
    textDecorationLine: 'underline',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowPaused: { opacity: 0.6 },
  body: { flex: 1 },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  meta: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  amount: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  income: { color: colors.success },
  add: { marginTop: spacing.md },
});
