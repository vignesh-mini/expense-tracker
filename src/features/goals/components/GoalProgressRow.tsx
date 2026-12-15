import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { IconTile } from '@/components/IconTile';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrencyShort } from '@/utils/format';
import { describePace } from '../describe';
import type { GoalSummary } from '../math';

interface GoalProgressRowProps {
  summary: GoalSummary;
  onPress: () => void;
  /** reached or closed goals: dimmed, kept for history */
  dim?: boolean;
}

/** Icon, name, a progress bar and one line of pace. Plain, so it sits inside any card or list. */
export function GoalProgressRow({ summary, onPress, dim }: GoalProgressRowProps) {
  const { goal } = summary;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, dim && styles.rowDim]}
      accessibilityRole="button"
      accessibilityLabel={`${goal.title}, ${summary.percent} percent`}
    >
      <IconTile icon={goal.icon} color={goal.color} size={44} iconSize={22} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {goal.title}
          </Text>
          <Text style={styles.percent}>{summary.percent}%</Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${summary.percent}%`, backgroundColor: goal.color }]} />
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {formatCurrencyShort(summary.saved)} of {formatCurrencyShort(goal.targetAmount)} · {describePace(summary)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowPressed: { opacity: 0.7 },
  rowDim: { opacity: 0.6 },
  body: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: typography.body, fontWeight: '600', color: colors.text },
  percent: { fontSize: typography.small, fontWeight: '700', color: colors.text },
  track: {
    height: 6,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    overflow: 'hidden',
    marginVertical: spacing.xs,
  },
  fill: { height: '100%', borderRadius: radius.full },
  meta: { fontSize: typography.small, color: colors.textMuted },
});
