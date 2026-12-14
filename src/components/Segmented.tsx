import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Gradient } from './Gradient';

interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * A two-or-three-way switch in the pill style used across the app. The
 * selected segment is the accent gradient with a glow (design refresh,
 * lesson 26), the rest sit on a glass track.
 * Generic over the option keys, so `onChange` is typed to exactly the keys
 * you passed in: `<Segmented options={[{ key: 'day' }, { key: 'category' }]} />`
 * gives `onChange: (value: 'day' | 'category') => void`.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.pill}>
      {options.map((option) => {
        const selected = option.key === value;
        const label = <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            style={[styles.segment, selected && styles.segmentSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            {selected ? <Gradient style={styles.segmentFill}>{label}</Gradient> : label}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.whiteFaint,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    borderRadius: radius.full,
    padding: 3,
  },
  segment: { borderRadius: radius.full, overflow: 'hidden' },
  segmentSelected: { ...shadow.glow },
  segmentFill: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.md, borderRadius: radius.full },
  text: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
  },
  textSelected: { paddingVertical: 0, paddingHorizontal: 0, color: colors.white, fontWeight: '700' },
});
