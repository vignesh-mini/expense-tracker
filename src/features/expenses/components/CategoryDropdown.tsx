import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import type { CategoryOption } from '@/features/categories/selectors';
import { colors, radius, type } from '@/theme';
import { categoryFill, type CategoryMeta } from '../categories';
import type { ExpenseCategory } from '../types';

/**
 * The two halves of a compact category "dropdown", kept apart so the caller decides where the
 * choices unfold (under a list line, under a form row) and owns the open/closed state:
 *
 *   CategoryPill     the closed control: a tinted square with the category icon and a chevron
 *   CategoryChoices  the open panel: every option as a wrapping chip, the current one tinted
 *
 * It replaces the big tile grid wherever vertical space matters (the add-many sheet, the single
 * form). The grid stays for the recurring-rule form, which has room for it.
 */
export function CategoryPill({
  meta,
  open,
  onPress,
  accessibilityLabel,
}: {
  meta: CategoryMeta;
  open: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.pill, { backgroundColor: categoryFill(meta) }]}
      // The pill draws 38px tall to sit level with the text input beside it; the slop lifts the
      // touch target to 54px (release audit M17). Vertical only: the input starts right of it.
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={accessibilityLabel}
    >
      <Ionicons name={meta.icon} size={18} color={meta.color} />
      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={12} color={meta.color} />
    </Pressable>
  );
}

export function CategoryChoices({
  options,
  value,
  onPick,
}: {
  options: CategoryOption[];
  value: ExpenseCategory;
  onPick: (id: ExpenseCategory) => void;
}) {
  return (
    <View style={styles.choices}>
      {options.map(({ id, meta }) => {
        const selected = id === value;
        return (
          <Pressable
            key={id}
            onPress={() => onPick(id)}
            style={[styles.option, selected && { backgroundColor: categoryFill(meta), borderColor: meta.color }]}
            // 36px chip + 4px slop each side = the 44px target; the 8px row gap keeps slops apart.
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="button"
            accessibilityState={{ selected }}
          >
            <Ionicons name={meta.icon} size={14} color={selected ? meta.color : colors.textMuted} />
            <Text style={[styles.optionText, selected && { color: meta.color, fontWeight: '800' }]}>{meta.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 38,
    paddingHorizontal: 9,
    borderRadius: radius.md,
  },
  // rowGap 8 (not 6) so one chip's hitSlop never reaches into the row below.
  choices: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 8, paddingTop: 8, paddingBottom: 4 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: 11,
  },
  optionText: { ...type.chip, color: colors.textMuted },
});
