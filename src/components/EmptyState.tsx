import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, typography } from '@/theme';
import { Gradient } from './Gradient';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface EmptyStateProps {
  icon: IoniconName;
  title: string;
  message: string;
}

/**
 * "Nothing here yet", said kindly. The icon sits in a sheened disc with a
 * faint accent halo (design refresh, lesson 26) so an empty screen still
 * looks designed rather than broken.
 */
export function EmptyState({ icon, title, message }: EmptyStateProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.halo}>
        <Gradient tone="surface" style={styles.disc}>
          <Ionicons name={icon} size={30} color={colors.primaryLight} />
        </Gradient>
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  halo: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  disc: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: typography.heading, fontWeight: '700', color: colors.text, textAlign: 'center' },
  message: { fontSize: typography.body, color: colors.textMuted, textAlign: 'center', maxWidth: 280, lineHeight: 22 },
});
