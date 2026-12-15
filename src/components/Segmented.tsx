import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Gradient } from './Gradient';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface SegmentedProps<T extends string> {
  options: readonly { key: T; label: string; icon?: IoniconName }[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * A two-or-three-way switch in the pill style used across the app. The
 * selected segment is the accent gradient with a glow (design refresh,
 * lesson 26), the rest sit on a glass track; an optional icon sits before
 * each label (the transaction form's Expense / Income / Transfer).
 * Generic over the option keys, so `onChange` is typed to exactly the keys
 * you passed in: `<Segmented options={[{ key: 'day' }, { key: 'category' }]} />`
 * gives `onChange: (value: 'day' | 'category') => void`.
 */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <View style={styles.pill}>
      {options.map((option) => {
        const selected = option.key === value;
        const content = (
          <View style={styles.content}>
            {option.icon ? (
              <Ionicons name={option.icon} size={14} color={selected ? colors.white : colors.textMuted} />
            ) : null}
            <Text style={[styles.text, selected && styles.textSelected]}>{option.label}</Text>
          </View>
        );
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            style={[styles.segment, selected && styles.segmentSelected]}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            {selected ? <Gradient style={styles.fill}>{content}</Gradient> : <View style={styles.fill}>{content}</View>}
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
  fill: { paddingVertical: spacing.xs + 2, paddingHorizontal: spacing.md, borderRadius: radius.full },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  text: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  textSelected: { color: colors.white, fontWeight: '700' },
});
