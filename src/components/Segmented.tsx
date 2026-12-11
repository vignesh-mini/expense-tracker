import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<{ key: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

/**
 * A two-or-three-way switch in the pill style used across the app.
 * Generic over the option keys, so `onChange` is typed to exactly the keys
 * you passed in: `<Segmented options={[{ key: 'day' }, { key: 'category' }]} />`
 * gives `onChange: (value: 'day' | 'category') => void`.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.pill}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            style={[styles.segment, selected && styles.segmentSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    padding: 3,
  },
  segment: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.md, borderRadius: radius.full },
  segmentSelected: { backgroundColor: colors.primary },
  text: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  textSelected: { color: colors.white },
});
