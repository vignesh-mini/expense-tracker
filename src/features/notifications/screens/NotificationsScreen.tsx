import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { memo, useEffect, useLayoutEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import type { RootStackParamList } from '@/navigation/types';
import { colors, type, typography } from '@/theme';
import { formatRelativeTime } from '@/utils/format';
import { allNotificationsRead, notificationsCleared, selectNotifications } from '../notificationsSlice';
import type { AppNotification, IoniconName, NotificationTone } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const TONE_META: Record<NotificationTone, { icon: IoniconName; color: string; soft: string }> = {
  info: { icon: 'information-circle-outline', color: colors.primaryLight, soft: colors.primarySoft },
  success: { icon: 'checkmark-circle-outline', color: colors.success, soft: colors.successSoft },
  warning: { icon: 'alert-circle-outline', color: colors.warning, soft: colors.warningSoft },
  danger: { icon: 'close-circle-outline', color: colors.danger, soft: colors.dangerSoft },
};

/** The tray behind the bell. Opening it marks everything read; the header has Clear. */
export function NotificationsScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const items = useAppSelector(selectNotifications);

  // Opening the tray is the acknowledgement; the badge on the bell drops to zero.
  useEffect(() => {
    dispatch(allNotificationsRead());
  }, [dispatch]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        items.length > 0 ? (
          <Pressable
            onPress={async () => {
              const confirmed = await dialog.confirm({
                title: 'Clear all notifications?',
                message: 'They are only stored on this phone.',
                confirmLabel: 'Clear',
                destructive: true,
                icon: 'trash-outline',
              });
              if (confirmed) dispatch(notificationsCleared());
            }}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, items.length, dialog, dispatch]);

  return (
    <Screen scroll edges={['bottom']}>
      {items.length === 0 ? (
        <EmptyState
          icon="notifications-off-outline"
          title="Nothing yet"
          message="Budget warnings and reminders will collect here."
        />
      ) : (
        // One white card, rows divided by hairlines (audit M15), like every other list.
        <Card>
          {items.map((item, index) => (
            <NotificationRow key={item.id} item={item} first={index === 0} />
          ))}
        </Card>
      )}
    </Screen>
  );
}

/**
 * One row, memoised: a notification never changes once raised, so when a new one lands at the
 * top only the new row renders and the rows below keep their last output (release audit L5).
 * The tray is capped at MAX_NOTIFICATIONS (tray.ts), which is why a plain map inside the page's
 * ScrollView is enough here and a FlatList would be machinery without a job.
 */
const NotificationRow = memo(function NotificationRow({ item, first }: { item: AppNotification; first: boolean }) {
  const meta = TONE_META[item.tone];
  return (
    <ListRow
      icon={item.icon ?? meta.icon}
      color={meta.color}
      tint={meta.soft}
      title={item.title}
      caption={item.body}
      // A notification's body is a sentence or two, not a one-line caption.
      captionLines={3}
      right={<Text style={styles.time}>{formatRelativeTime(item.createdAt)}</Text>}
      first={first}
    />
  );
});

const styles = StyleSheet.create({
  clear: { color: colors.primaryLight, fontWeight: '600', fontSize: typography.body },
  // Top-aligned, the way a tray reads: the time belongs to the title line, not the middle of the body.
  time: { ...type.rowCaption, color: colors.textMuted, alignSelf: 'flex-start', marginTop: 2 },
});
