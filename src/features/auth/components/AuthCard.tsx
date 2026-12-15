import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { colors, radius, shadow, spacing, typography } from '@/theme';

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/**
 * The card that holds an auth form (Fresh Light, lesson 27): a white card with
 * the card shadow overlapping the green panel, the title, a one-line subtitle
 * and a short hero-green accent bar.
 */
export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      <PrimaryGradient style={styles.accent} />
      {children}
    </View>
  );
}

interface DividerLinkProps {
  text: string;
  linkText: string;
  onPress: () => void;
}

/** "── New here? Create an account ──": a centred sentence with a hairline on each side. */
export function DividerLink({ text, linkText, onPress }: DividerLinkProps) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.line} />
      <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link">
        <Text style={styles.dividerText}>
          {text} <Text style={styles.link}>{linkText}</Text>
        </Text>
      </Pressable>
      <View style={styles.line} />
    </View>
  );
}

/** Decorative page dots under the card, as in the design. Hidden from screen readers. */
export function PagerDots({ count = 3, active = 0 }: { count?: number; active?: number }) {
  return (
    <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={[styles.dot, index === active && styles.dotActive]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.hero,
    padding: spacing.lg,
    ...shadow.card,
  },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: colors.text },
  subtitle: { fontSize: typography.small + 1, color: colors.textMuted, marginTop: spacing.xs },
  accent: { width: 80, height: 4, borderRadius: 2, marginTop: spacing.sm, marginBottom: spacing.lg },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: typography.small },
  link: { color: colors.primaryLight, fontWeight: '800' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotActive: { backgroundColor: colors.primary, width: 10, height: 10, borderRadius: 5 },
});
