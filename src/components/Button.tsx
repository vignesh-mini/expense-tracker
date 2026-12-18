import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, type } from '@/theme';

/** primary = hero green, secondary = mint tint, danger = peach tint, ghost = white with a hairline */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Variant = ButtonVariant;
type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  /** 'sm' for inline actions inside cards and rows; 'xs' for the navigation header and a row's right slot */
  size?: 'md' | 'sm' | 'xs';
  loading?: boolean;
  disabled?: boolean;
  /** an icon next to the label, e.g. "arrow-forward" on Sign in */
  icon?: IoniconName;
  /** which side of the label the icon sits; "left" for "+ Add expense" */
  iconPosition?: 'left' | 'right';
  /** what a screen reader says when the title alone is too terse: "Add" in a header reads "Add account" */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const LABEL_COLOR: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.primaryLight,
  danger: colors.danger,
  ghost: colors.text,
};

/** Fill at rest and while pressed (spec 11.2: darken one step, no scale). */
const FILL: Record<Variant, { rest: string; pressed: string }> = {
  primary: { rest: colors.hero, pressed: colors.heroPressed },
  secondary: { rest: colors.primarySoft, pressed: colors.primarySoftPressed },
  danger: { rest: colors.dangerSoft, pressed: colors.dangerSoftPressed },
  ghost: { rest: colors.surface, pressed: colors.background },
};

/**
 * A reusable button.
 *
 * - `Pressable` is the modern press primitive (TouchableOpacity is legacy).
 * - The style prop can be a FUNCTION that receives `{ pressed }`, so we can
 *   give visual feedback without any state.
 * - `loading` swaps the label for a spinner AND disables presses, so a user
 *   cannot double-submit a form while a network request is in flight.
 * - Fresh Light (lesson 27, spec 8.13): the primary button is the flat hero
 *   green, 54px high, radius 20, label 14.5/800. Pressed darkens the fill one
 *   step instead of shrinking; disabled is 40% opacity with no shadow.
 * - `size="xs"` is the 32px pill for a navigation header (release audit M14:
 *   the ONE action a list screen exists for, Add, sits there) and for a
 *   row's right slot. A 6px hit slop all round makes up the 44px target
 *   (audit M17) without making the pill taller than the header.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconPosition = 'right',
  accessibilityLabel,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const labelColor = LABEL_COLOR[variant];
  // 'xs' is 'sm' (round, 12.5 label, 16px icon) at 32px high.
  const small = size !== 'md';
  const tiny = size === 'xs';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={tiny ? 6 : undefined}
      style={({ pressed }) => [
        styles.base,
        small && styles.baseSmall,
        tiny && styles.baseTiny,
        { backgroundColor: pressed ? FILL[variant].pressed : FILL[variant].rest },
        variant === 'ghost' && styles.ghost,
        variant === 'ghost' && !isDisabled && shadow.card,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.row}>
          {icon && iconPosition === 'left' ? <Ionicons name={icon} size={small ? 16 : 18} color={labelColor} /> : null}
          <Text style={[styles.label, small && styles.labelSmall, { color: labelColor }]}>{title}</Text>
          {icon && iconPosition === 'right' ? <Ionicons name={icon} size={small ? 16 : 18} color={labelColor} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radius.tileL,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  baseSmall: { minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.full },
  baseTiny: { minHeight: 32, paddingHorizontal: spacing.sm + 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ghost: { borderWidth: 1, borderColor: colors.border },
  disabled: { opacity: 0.4 },
  label: { ...type.button },
  labelSmall: { fontSize: 12.5 },
});
