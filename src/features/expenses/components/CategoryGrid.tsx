import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gradient } from '@/components/Gradient';
import { IconTile } from '@/components/IconTile';
import type { CategoryOption } from '@/features/categories/selectors';
import { colors, radius, spacing, typography } from '@/theme';
import type { ExpenseCategory } from '../types';

interface CategoryGridProps {
  label: string;
  options: CategoryOption[];
  value: ExpenseCategory;
  onChange: (id: ExpenseCategory) => void;
}

/** "#D946EF" -> "#D946EF29": the category colour at 16% alpha, the same wash the list rows use. */
const wash = (hex: string) => (hex.length === 7 ? `${hex}29` : colors.primarySoft);

/**
 * The tile grid: four per row on a sheened panel. Every tile carries a wash
 * of its own colour (design refresh, lesson 26), so the grid reads as a
 * palette and the selected tile, the gradient one, still stands out. Shared
 * by the expense picker, the income-source picker and the recurring-rule
 * form, which is why it is a component and not a block inside one screen.
 */
export function CategoryGrid({ label, options, value, onChange }: CategoryGridProps) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <Gradient tone="surface" style={styles.panel}>
        <View style={styles.grid}>
          {options.map(({ id, meta }) => {
            const selected = id === value;
            return (
              <Pressable
                key={id}
                onPress={() => onChange(id)}
                style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={meta.label}
              >
                <IconTile
                  icon={meta.icon}
                  active={selected}
                  color={meta.color}
                  tint={wash(meta.color)}
                  size={50}
                  iconSize={24}
                />
                <Text
                  style={[styles.tileLabel, selected && styles.tileLabelSelected]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {meta.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Gradient>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  panel: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.lg,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tilePressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  tileLabel: { fontSize: 11, fontWeight: '500', color: colors.textMuted, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.white, fontWeight: '700' },
});
