import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import type { CategoryOption } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing } from '@/theme';
import type { ExpenseCategory } from '../types';

interface CategoryGridProps {
  label: string;
  options: CategoryOption[];
  value: ExpenseCategory;
  onChange: (id: ExpenseCategory) => void;
}

/** "#D946EF" -> "#D946EF29": the category colour at 16% alpha, the same wash the list rows use. */
const wash = (hex: string) => (hex.length === 7 ? `${hex}29` : colors.primarySoft);

/** Two rows of four stay visible; "View all" unfolds the rest. */
const VISIBLE = 8;

/**
 * The tile grid, four per row. Each tile is a small card: a wash of its own
 * colour behind the icon, the label inside. The selected one wears a gradient
 * frame and a check badge (design refresh, lesson 26). Shared by the expense
 * picker, the income-source picker and the recurring-rule form, which is why
 * it is a component and not a block inside one screen.
 */
export function CategoryGrid({ label, options, value, onChange }: CategoryGridProps) {
  // Unfolded state is local: it resets when the form closes, which is what you want.
  const [expanded, setExpanded] = useState(false);
  const selectedIndex = options.findIndex((option) => option.id === value);
  // Never hide the selected tile behind "View all".
  const showAll = expanded || options.length <= VISIBLE || selectedIndex >= VISIBLE;
  const visible = showAll ? options : options.slice(0, VISIBLE);

  return (
    <View style={styles.wrapper}>
      <FieldLabel
        text={label}
        icon="grid-outline"
        action={
          options.length > VISIBLE
            ? { label: showAll ? 'Show less' : 'View all', onPress: () => setExpanded(!showAll) }
            : undefined
        }
      />
      <View style={styles.grid}>
        {visible.map(({ id, meta }) => {
          const selected = id === value;
          const tile = (
            <Gradient tone="surface" style={styles.tile}>
              <View style={[styles.iconWash, { backgroundColor: wash(meta.color) }]}>
                <Ionicons name={meta.icon} size={24} color={meta.color} />
              </View>
              <Text style={[styles.tileLabel, selected && styles.tileLabelSelected]} numberOfLines={2}>
                {meta.label}
              </Text>
            </Gradient>
          );
          return (
            <Pressable
              key={id}
              onPress={() => onChange(id)}
              style={({ pressed }) => [styles.cell, pressed && styles.cellPressed]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
            >
              {selected ? (
                // A 2px gradient frame: the gradient is the outer box, the tile sits inside it.
                <Gradient style={styles.frame}>
                  {tile}
                  <Gradient style={styles.badge}>
                    <Ionicons name="checkmark" size={11} color={colors.white} />
                  </Gradient>
                </Gradient>
              ) : (
                <View style={styles.frameQuiet}>{tile}</View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const FRAME = 2;

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xs },
  cell: { width: '25%', padding: spacing.xs },
  cellPressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  frame: { borderRadius: radius.lg + FRAME, padding: FRAME, ...shadow.glow },
  frameQuiet: { borderRadius: radius.lg + FRAME, padding: FRAME },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    minHeight: 86,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
  },
  iconWash: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 11, fontWeight: '600', color: colors.textMuted, textAlign: 'center' },
  tileLabelSelected: { color: colors.text },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
});
