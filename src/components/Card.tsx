import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { colors, layout, radius, shadow, spacing, type } from '@/theme';
import { Gradient, type GradientTone } from './Gradient';

interface CardProps {
  title?: string;
  /** optional link in the header, e.g. "See all" */
  action?: { label: string; onPress: () => void };
  /** a coloured dot before the title, to tie a card to a tone (success for savings, warning for debts) */
  tone?: Exclude<GradientTone, 'surface' | 'page'>;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's surface. Fresh Light (lesson 27, spec 8.5/8.6): a flat white card,
 * radius 22, no border, the faint card shadow. The header is a 15/800 title
 * with an optional text link on the right ("See all"), the way the spec's
 * Recent card reads.
 */
export function Card({ title, action, tone, children, style }: CardProps) {
  return (
    <View style={[styles.card, style]}>
      {title ? (
        <View style={styles.header}>
          {tone ? <Gradient tone={tone} style={styles.dot} /> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {action ? (
            <Pressable
              onPress={action.onPress}
              hitSlop={12}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Text style={styles.actionText}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm + 2 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  title: { ...type.cardTitle, flex: 1, flexShrink: 1, color: colors.text },
  // flexShrink 0: the title yields, never the link.
  action: { flexShrink: 0 },
  actionPressed: { opacity: 0.6 },
  actionText: { ...type.link, color: colors.primaryLight },
});
