import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';
import { useT } from '@/i18n';
import { TAX_SECTIONS, type TaxSection } from '../tax';

interface TaxSectionPickerProps {
  value: TaxSection | null;
  onChange: (section: TaxSection | null) => void;
}

/**
 * "Tax saving" (lesson 48): None / 80C / 80D / NPS as chips, the GoalPicker's
 * shape. The form shows it only for entries that are often tax-saving (see
 * TAX_CATEGORIES and suggestTaxSection), so a tea never asks about 80C.
 */
export function TaxSectionPicker({ value, onChange }: TaxSectionPickerProps) {
  const t = useT();
  const options: { key: TaxSection | null; label: string }[] = [
    { key: null, label: t.common.none },
    ...TAX_SECTIONS.map((section) => ({ key: section, label: t.tax.sections[section] })),
  ];
  return (
    <View style={styles.wrapper}>
      <FieldLabel text={t.tax.pickerLabel} icon="receipt-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((option) => {
          const selected = option.key === value;
          return (
            <Pressable
              key={option.key ?? 'none'}
              onPress={() => onChange(option.key)}
              style={[styles.chip, selected && styles.chipSelected]}
              // 36px chip + 4px slop each side = 44px (audit M17), like the goal and account pickers.
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${t.tax.pickerLabel}: ${option.label}`}
            >
              {selected ? (
                <Gradient style={styles.chipFill}>
                  <Text style={[styles.chipText, styles.chipTextSelected]}>{option.label}</Text>
                </Gradient>
              ) : (
                <View style={styles.chipFill}>
                  <Text style={styles.chipText}>{option.label}</Text>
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
  },
  chipSelected: { borderColor: colors.primary },
  chipFill: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
});
