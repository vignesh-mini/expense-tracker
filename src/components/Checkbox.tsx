import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing, typography } from '@/theme';
import { Gradient } from './Gradient';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

/**
 * React Native has no checkbox primitive (the old one was removed from core),
 * so this is a Pressable that draws one: a filled hero-green square with a white
 * tick when checked, an outlined square otherwise. `accessibilityRole`
 * "checkbox" plus `accessibilityState.checked` is what screen readers need.
 */
export function Checkbox({ checked, onChange, label }: CheckboxProps) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      style={styles.row}
      hitSlop={6}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
    >
      {checked ? (
        <Gradient style={styles.box}>
          <Ionicons name="checkmark" size={16} color={colors.white} />
        </Gradient>
      ) : (
        <View style={styles.box} />
      )}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { color: colors.text, fontSize: typography.small, fontWeight: '500' },
});
