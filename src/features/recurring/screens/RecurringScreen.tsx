import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectRecurringLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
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

/** Every rule in one card, soonest due first; paused and ended rules sink to the bottom. */
export function RecurringScreen({ navigation }: Props) {
  const rules = useAppSelector(selectRecurringRules);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const loading = useAppSelector(selectRecurringLoading);
  const today = todayISO();

  const sorted = [...rules].sort((a, b) => {
    const dueA = a.paused ? '9999' : (nextDueOnOrAfter(a, today) ?? '9998');
    const dueB = b.paused ? '9999' : (nextDueOnOrAfter(b, today) ?? '9998');
    return dueA.localeCompare(dueB);
  });

  const add = () => navigation.navigate('AddEditRecurring');

  // One Add recipe (release audit M14): Add in the header, an inline button only when the list is empty.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title="Add"
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel="Add rule"
          onPress={() => navigation.navigate('AddEditRecurring')}
        />
      ),
    });
  }, [navigation]);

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
        <>
          <EmptyState
            icon="repeat-outline"
            title="No recurring rules"
            message="Rent, salary, EMIs, subscriptions: add them once and the app enters them for you."
          />
          <Button title="Add rule" icon="add" iconPosition="left" size="sm" onPress={add} style={styles.emptyAdd} />
        </>
      ) : (
        // One white card, rows divided by hairlines (audit M15).
        <Card>
          {sorted.map((rule, index) => (
            <RuleRow
              key={rule.id}
              rule={rule}
              metaMap={metaMap}
              today={today}
              first={index === 0}
              onPress={() => navigation.navigate('AddEditRecurring', { ruleId: rule.id })}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function RuleRow({
  rule,
  metaMap,
  today,
  first,
  onPress,
}: {
  rule: RecurringRule;
  metaMap: CategoryMetaMap;
  today: string;
  first: boolean;
  onPress: () => void;
}) {
  const meta = getCategoryMeta(metaMap, rule.category);
  const next = rule.paused ? null : nextDueOnOrAfter(rule, today);
  const status = rule.paused ? 'Paused' : next ? `next ${formatDate(next)}` : 'Ended';
  // A state that needs a glance gets the badge (sand = attention, neutral = over); the next date stays in the caption.
  const badge = rule.paused
    ? ({ label: 'Paused', tint: 'sand' } as const)
    : !next
      ? ({ label: 'Ended', tint: 'neutral' } as const)
      : undefined;
  const caption = [
    FREQUENCY_LABEL[rule.frequency],
    rule.mode === 'manual' ? 'remind only' : null,
    next ? `next ${formatDate(next)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ListRow
      icon={meta.icon}
      color={meta.color}
      tint={categoryFill(meta)}
      title={rule.title}
      caption={caption}
      badge={badge}
      // Same direction marks as every list (lesson 27): +₹ in, −₹ out, plain for a transfer.
      value={formatSignedCurrency(
        rule.amount,
        rule.kind === 'income' ? 'in' : rule.kind === 'transfer' ? 'none' : 'out',
      )}
      valueTone={rule.kind === 'income' ? 'in' : rule.kind === 'transfer' ? 'muted' : 'default'}
      first={first}
      dim={rule.paused}
      onPress={onPress}
      accessibilityLabel={`${rule.title}, ${FREQUENCY_LABEL[rule.frequency]}, ${status}`}
    />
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
  emptyAdd: { alignSelf: 'center' },
});
