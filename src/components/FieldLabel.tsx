import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing, typography } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface FieldLabelProps {
  text: string;
  /** a small accent icon before the text (design refresh, lesson 26) */
  icon?: IoniconName;
  /** an optional link at the right edge, e.g. "View all" */
  action?: { label: string; onPress: () => void };
  /** the accent turns primary while the field is focused */
  active?: boolean;
}

/**
 * The small uppercase caption above a form field, shared by TextField,
 * DateField and the category grid so every form speaks one language.
 */
export function FieldLabel({ text, icon, action, active = false }: FieldLabelProps) {
  return (
    <View style={styles.row}>
      {icon ? <Ionicons name={icon} size={13} color={active ? colors.primaryLight : colors.primary} /> : null}
      <Text style={[styles.text, active && styles.textActive]}>{text}</Text>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8} accessibilityRole="button" style={styles.action}>
          <Text style={styles.actionText}>{action.label} →</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, marginBottom: spacing.sm },
  text: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  textActive: { color: colors.primaryLight },
  action: { marginLeft: 'auto' },
  actionText: { fontSize: typography.small, fontWeight: '600', color: colors.primary },
});
