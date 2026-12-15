import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string; icon?: IoniconName }[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * A two-or-three-way switch (spec 8.8): a white pill with 4px of padding and
 * the control shadow; the selected segment is filled hero green with a white
 * 13/800 label, the rest are muted 13/700. Each segment's hit area is
 * stretched to 44px with hitSlop, beyond the visible ~34px.
 * Generic over the option keys, so `onChange` is typed to exactly the keys
 * you passed in: `<Segmented options={[{ key: 'day' }, { key: 'category' }]} />`
 * gives `onChange: (value: 'day' | 'category') => void`.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.pill} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.segment, selected && styles.segmentSelected]}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
          >
            {option.icon ? (
              <Ionicons name={option.icon} size={14} color={selected ? colors.white : colors.textMuted} />
            ) : null}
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
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.full,
    padding: 4,
    ...shadow.control,
  },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  segmentSelected: { backgroundColor: colors.hero },
  text: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  textSelected: { color: colors.white, fontWeight: '800' },
});
