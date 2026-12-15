import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';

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
        <NavArrow icon="chevron-back" label="Previous" onPress={onPrev} />
        <View style={styles.labelWrap}>
          <Text style={styles.label}>{label}</Text>
          {showNow ? (
            <Pressable onPress={onNow} hitSlop={8}>
              <Text style={styles.now}>Back to now</Text>
            </Pressable>
          ) : null}
        </View>
        <NavArrow icon="chevron-forward" label="Next" onPress={onNext} />
      </View>
    </View>
  );
}

function NavArrow({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  segments: {
    flexDirection: 'row',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    padding: 3,
    marginBottom: spacing.md,
  },
  segment: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.lg, borderRadius: radius.full },
  segmentSelected: { backgroundColor: colors.primary },
  segmentText: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  segmentTextSelected: { color: colors.white },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // the same raised-tile look as IconTile, for the two arrows
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.raised,
  },
  arrowPressed: { backgroundColor: colors.surfaceElevated },
  labelWrap: { alignItems: 'center' },
  label: { fontSize: typography.heading, fontWeight: '700', color: colors.text },
  now: { fontSize: typography.small, fontWeight: '600', color: colors.primaryLight, marginTop: 2 },
});
