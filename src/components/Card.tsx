import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Gradient, type GradientTone } from './Gradient';

interface CardProps {
  title?: string;
  /** optional link in the header, e.g. "Edit"; rendered as a small pill */
  action?: { label: string; onPress: () => void };
  /** a coloured dot before the title, to tie a card to a tone (success for savings, warning for debts) */
  tone?: Exclude<GradientTone, 'surface' | 'page'>;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The app's surface (design refresh, lesson 26): a soft sheen gradient
 * (lit top-left, surface bottom-right) under a hairline edge highlight, so a
 * card reads as a raised panel instead of a flat rectangle. The dashboard is
 * a stack of these; every list row group and form section uses the same look.
 */
export function Card({ title, action, tone, children, style }: CardProps) {
  return (
    <Gradient tone="surface" style={[styles.card, style]}>
      {title ? (
        <View style={styles.header}>
          {tone ? <Gradient tone={tone} style={styles.dot} /> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {action ? (
            <Pressable
              onPress={action.onPress}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
            >
              <Text style={styles.actionText}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </Gradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.soft,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  title: {
    flex: 1,
    flexShrink: 1,
    fontSize: typography.heading,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.2,
  },
  // flexShrink 0: the title yields, never the pill (a wider typeface squeezed "Manage" to "Manag").
  action: {
    flexShrink: 0,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  actionPressed: { opacity: 0.7 },
  actionText: { fontSize: typography.small, fontWeight: '700', color: colors.primaryLight },
});
