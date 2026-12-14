import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconTile } from '@/components/IconTile';
import type { CategoryOption } from '@/features/categories/selectors';
import { colors, spacing, typography } from '@/theme';
import type { ExpenseCategory } from '../types';

interface CategoryGridProps {
  label: string;
  options: CategoryOption[];
  value: ExpenseCategory;
  onChange: (id: ExpenseCategory) => void;
}

/**
 * The tile grid: four per row, a raised tile at rest and a gradient tile when
 * selected (the Figma icon style). Shared by the expense picker, the income-
 * source picker and the recurring-rule form, which is why it is a component
 * and not a block inside one screen.
 */
export function CategoryGrid({ label, options, value, onChange }: CategoryGridProps) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.grid}>
        {options.map(({ id, meta }) => {
          const selected = id === value;
          return (
            <Pressable
              key={id}
              onPress={() => onChange(id)}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
            >
              <IconTile icon={meta.icon} active={selected} color={meta.color} size={50} iconSize={24} />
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.lg },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11, fontWeight: '500', color: colors.textMuted, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.white, fontWeight: '700' },
});
