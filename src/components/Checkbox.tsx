import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, typography } from '@/theme';

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

/**
 * React Native has no checkbox primitive (the old one was removed from core),
 * so this is a Pressable that draws one: a round hero-green disc with a white
 * tick when checked, an outlined white circle otherwise. `accessibilityRole`
 * "checkbox" plus `accessibilityState.checked` is what screen readers need.
 *
 * The checked look is its OWN style applied AFTER the base, so the fill always
 * wins. (A bug worth remembering: when the base style gained a white
 * background, it overrode the green fill underneath it and the tick became
 * white-on-white: the box toggled, but nobody could see it.)
 */
export function Checkbox({ checked, onChange, label }: CheckboxProps) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      style={styles.row}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
    >
      <View style={[styles.circle, checked && styles.circleChecked]}>
        {checked ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  circle: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleChecked: { backgroundColor: colors.hero, borderColor: colors.hero },
  label: { color: colors.text, fontSize: typography.small, fontWeight: '600' },
});
