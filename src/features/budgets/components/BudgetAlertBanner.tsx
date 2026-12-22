import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';
import type { BudgetLine } from '../types';
import { useT } from '@/i18n';

interface BudgetAlertBannerProps {
  /** already sorted worst-first by selectBudgetAlerts */
  alerts: BudgetLine[];
  onPress?: () => void;
}

/**
 * A persistent reminder, as opposed to the one-off alert in useBudgetAlerts.
 * Renders nothing when everything is on track, so screens can always include
 * it without an `if`.
 */
export function BudgetAlertBanner({ alerts, onPress }: BudgetAlertBannerProps) {
  const t = useT();
  const worst = alerts[0];
  if (!worst) return null;

  const isOver = worst.status === 'over';
  const title = `${isOver ? t.budgetBanner.over : t.budgetBanner.close}: ${worst.label}`;
  const detail = isOver
    ? t.budgetBanner.overBy(formatCurrency(-worst.remaining), formatCurrency(worst.limit))
    : t.budgetBanner.left(formatCurrency(worst.remaining), formatCurrency(worst.limit));
  const more = alerts.length > 1 ? t.budgetBanner.more(alerts.length - 1) : '';

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.banner, isOver ? styles.over : styles.warning]}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <Ionicons name={isOver ? 'alert-circle' : 'warning'} size={22} color={isOver ? colors.danger : colors.warning} />
      <View style={styles.body}>
        <Text style={[styles.title, { color: isOver ? colors.danger : colors.warning }]}>{title}</Text>
        <Text style={styles.detail}>
          {detail}
          {more}
        </Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md - 4,
    paddingHorizontal: spacing.md - 2,
    borderRadius: radius.tile,
    marginBottom: 14,
  },
  // Fresh Light (lesson 27): a flat tint tile like the Home tiles, no outline.
  over: { backgroundColor: colors.dangerSoft },
  warning: { backgroundColor: colors.warningSoft },
  body: { flex: 1 },
  title: { fontSize: 14, fontWeight: '800' },
  detail: { fontSize: typography.small, color: colors.text, marginTop: 2 },
});
