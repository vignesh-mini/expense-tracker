import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Segmented } from '@/components/Segmented';
import { colors, layout, radius, shadow, type } from '@/theme';
import { useT } from '@/i18n';

export type Period = 'month' | 'year';

interface PeriodHeaderProps {
  /** the screen title on the left of the Month / Year switch */
  title: string;
  period: Period;
  onPeriodChange: (period: Period) => void;
  /** "December 2026" or "2026" */
  label: string;
  onPrev: () => void;
  onNext: () => void;
  /** false on the current period: there is no future to look at (spec 9.2) */
  canGoNext: boolean;
}

/**
 * The top of Insights (Fresh Light spec 9.2, blocks 1 and 2): the screen title
 * with the Month | Year segmented control, then the switcher row, previous /
 * centred title / next, in 44px white circles. Pure UI: no Redux.
 */
export function PeriodHeader({ title, period, onPeriodChange, label, onPrev, onNext, canGoNext }: PeriodHeaderProps) {
  const t = useT();
  // The Month | Year switch, worded in the current language (lesson 35).
  const options = [
    { key: 'month', label: t.insights.month },
    { key: 'year', label: t.insights.year },
  ] as const;
  return (
    <View>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Segmented options={options} value={period} onChange={onPeriodChange} />
      </View>

      <View style={styles.switcher}>
        <RoundButton icon="chevron-back" label={t.insights.previous[period]} onPress={onPrev} />
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <RoundButton icon="chevron-forward" label={t.insights.next[period]} onPress={onNext} disabled={!canGoNext} />
      </View>
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.round, pressed && styles.roundPressed, disabled && styles.roundDisabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
    marginBottom: layout.block,
  },
  title: { ...type.screenTitle, color: colors.text },
  switcher: { flexDirection: 'row', alignItems: 'center', marginBottom: layout.block },
  label: { ...type.monthTitle, flex: 1, textAlign: 'center', color: colors.text },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.control,
  },
  roundPressed: { backgroundColor: colors.edgeHighlight },
  // Spec 11.2: disabled = 40% opacity and no shadow.
  roundDisabled: { opacity: 0.4, shadowOpacity: 0, elevation: 0 },
});
