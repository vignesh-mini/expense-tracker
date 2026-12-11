import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

export type Period = 'month' | 'year';

interface PeriodHeaderProps {
  period: Period;
  onPeriodChange: (period: Period) => void;
  /** "December 2025" or "2025" */
  label: string;
  onPrev: () => void;
  onNext: () => void;
  /** show the "Now" shortcut when the user has navigated away from the current period */
  showNow: boolean;
  onNow: () => void;
}

/** Segmented Month / Year switch plus previous / next arrows. Pure UI: no Redux. */
export function PeriodHeader({ period, onPeriodChange, label, onPrev, onNext, showNow, onNow }: PeriodHeaderProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.segments}>
        {(['month', 'year'] as const).map((option) => {
          const selected = option === period;
          return (
            <Pressable
              key={option}
              onPress={() => onPeriodChange(option)}
              style={[styles.segment, selected && styles.segmentSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
                {option === 'month' ? 'Month' : 'Year'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.nav}>
        <Pressable onPress={onPrev} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View style={styles.labelWrap}>
          <Text style={styles.label}>{label}</Text>
          {showNow ? (
            <Pressable onPress={onNow} hitSlop={8}>
              <Text style={styles.now}>Back to now</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable onPress={onNext} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next">
          <Ionicons name="chevron-forward" size={24} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  segments: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.border,
    borderRadius: radius.full,
    padding: 3,
    marginBottom: spacing.md,
  },
  segment: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.lg, borderRadius: radius.full },
  segmentSelected: { backgroundColor: colors.surface },
  segmentText: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  segmentTextSelected: { color: colors.text },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  labelWrap: { alignItems: 'center' },
  label: { fontSize: typography.heading, fontWeight: '700', color: colors.text },
  now: { fontSize: typography.small, fontWeight: '600', color: colors.primary, marginTop: 2 },
});
