import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';
import { useT } from '@/i18n';
import { selectHoldings } from '../investmentsSlice';
import { HOLDING_TYPE_META } from '../types';

interface HoldingPickerProps {
  value: string | null;
  onChange: (id: string | null) => void;
}

/**
 * "Investment" on the entry form (lesson 54): None or one of the open holdings,
 * the GoalPicker's shape. The form shows it for an investment or savings
 * expense (money in) and for interest or other income (money out).
 */
export function HoldingPicker({ value, onChange }: HoldingPickerProps) {
  const t = useT();
  // An entry already tagged with a holding that was closed since still shows it.
  const holdings = useAppSelector(selectHoldings).filter((holding) => !holding.closed || holding.id === value);

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={t.investments.picker} icon="trending-up-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {[
          { id: null, name: t.common.none, icon: 'remove-circle-outline' as const },
          ...holdings.map((h) => ({ id: h.id, name: h.name, icon: HOLDING_TYPE_META[h.type].icon })),
        ].map((option) => {
          const selected = option.id === value;
          return (
            <Pressable
              key={option.id ?? 'none'}
              onPress={() => onChange(option.id)}
              style={[styles.chip, selected && styles.chipSelected]}
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t.investments.picker}: ${option.name}`}
            >
              {selected ? (
                <Gradient style={styles.chipFill}>
                  <Ionicons name={option.icon} size={16} color={colors.white} />
                  <Text style={[styles.chipText, styles.chipTextSelected]} numberOfLines={1}>
                    {option.name}
                  </Text>
                </Gradient>
              ) : (
                <View style={styles.chipFill}>
                  <Ionicons name={option.icon} size={16} color={colors.textMuted} />
                  <Text style={styles.chipText} numberOfLines={1}>
                    {option.name}
                  </Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  chips: { gap: spacing.sm, paddingVertical: 4 },
  chip: {
    minHeight: 36,
    borderRadius: radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 220,
  },
  chipSelected: { borderColor: colors.primary },
  chipFill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
});
