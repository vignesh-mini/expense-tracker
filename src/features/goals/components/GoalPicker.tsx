import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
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
      <FieldLabel text="Towards a goal" icon="flag-outline" />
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
      {selected ? (
        <Gradient style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={colors.white} />
          <Text style={[styles.chipText, styles.chipTextSelected]} numberOfLines={1}>
            {label}
          </Text>
        </Gradient>
      ) : (
        <View style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={color ?? colors.textMuted} />
          <Text style={styles.chipText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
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
    borderRadius: radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 200,
  },
  chipFill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipSelected: { borderColor: colors.primary },
  chipDashed: { borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: 'transparent' },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
});
