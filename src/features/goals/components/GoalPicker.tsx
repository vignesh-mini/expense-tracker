import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { colors, radius, spacing, typography } from '@/theme';
import { selectGoals } from '../goalsSlice';

interface GoalPickerProps {
  value: string | null;
  onChange: (id: string | null) => void;
}

/**
 * "Towards a goal": a strip of chips shown only when the entry is money set
 * aside (a savings/investment expense or a transfer). Same shape as the
 * account picker, including the trailing "Add" chip for first-time users.
 */
export function GoalPicker({ value, onChange }: GoalPickerProps) {
  const navigation = useNavigation();
  const goals = useAppSelector(selectGoals).filter((goal) => !goal.closed || goal.id === value);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Towards a goal</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="None" icon="remove-circle-outline" selected={value === null} onPress={() => onChange(null)} />
        {goals.map((goal) => (
          <Chip
            key={goal.id}
            label={goal.title}
            icon={goal.icon}
            color={goal.color}
            selected={value === goal.id}
            onPress={() => onChange(goal.id)}
          />
        ))}
        <Chip label="Add" icon="add" selected={false} onPress={() => navigation.navigate('AddEditGoal')} dashed />
      </ScrollView>
    </View>
  );
}

interface ChipProps {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress: () => void;
  color?: string;
  dashed?: boolean;
}

function Chip({ label, icon, selected, onPress, color, dashed }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, dashed && styles.chipDashed]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={16} color={selected ? colors.white : (color ?? colors.textMuted)} />
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 200,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDashed: { borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: 'transparent' },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
});
