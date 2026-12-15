import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';

interface AuthCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/**
 * The card that holds an auth form (Fresh Light, lesson 27): a white card with
 * the card shadow overlapping the green panel, the title and a one-line
 * subtitle. (The short accent bar under it was dropped in
 * lesson 27: one accent per area, and the Sign in button is that accent.)
 */
export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.hero,
    padding: spacing.lg,
    ...shadow.card,
  },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, color: colors.text },
  subtitle: {
    fontSize: typography.small + 1,
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: typography.small },
  link: { color: colors.primaryLight, fontWeight: '800' },
});
