import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { memo, useEffect, useLayoutEffect } from 'react';
import { FlatList, Pressable, StyleSheet, View, type ListRenderItem } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDialog } from '@/components/dialog';
import { EmptyState } from '@/components/EmptyState';
import { Gradient } from '@/components/Gradient';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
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
    <Screen edges={['bottom']} padded={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={renderNotification}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-off-outline"
            title="Nothing yet"
            message="Budget warnings and reminders will collect here."
          />
        }
      />
    </Screen>
  );
}

/**
 * One row, memoised: a notification never changes once raised, so a row only needs to render
 * again when its `item` object does. That only pays off if `renderItem` is STABLE: an inline
 * arrow in the screen is a new function on every render, and FlatList then re-renders every
 * cell regardless (release audit L5). Hence the module-level `renderNotification` below.
 */
const NotificationRow = memo(function NotificationRow({ item }: { item: AppNotification }) {
  const meta = TONE_META[item.tone];
  return (
    <Gradient tone="surface" style={styles.row}>
      <IconTile icon={item.icon ?? meta.icon} color={meta.color} tint={meta.soft} size={44} iconSize={22} />
      <View style={styles.body}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.text}>{item.body}</Text>
        <Text style={styles.time}>{formatRelativeTime(item.createdAt)}</Text>
      </View>
    </Gradient>
  );
});

// Defined once per module, not per render: the same function identity on every render.
const renderNotification: ListRenderItem<AppNotification> = ({ item }) => <NotificationRow item={item} />;

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: spacing.xl, flexGrow: 1 },
  separator: { height: spacing.sm },
  clear: { color: colors.primaryLight, fontWeight: '600', fontSize: typography.body },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
  },
  body: { flex: 1 },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  text: { fontSize: typography.small, color: colors.textMuted, marginTop: 2, lineHeight: 18 },
  time: { fontSize: 11, color: colors.textMuted, marginTop: spacing.xs },
});
