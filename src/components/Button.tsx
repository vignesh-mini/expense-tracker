import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { Gradient } from './Gradient';

/** primary = gradient with a glow, secondary = accent tint, danger = red tint, ghost = glass */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Variant = ButtonVariant;
type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  /** 'sm' for inline actions inside cards and rows */
  size?: 'md' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  /** an icon next to the label, e.g. "arrow-forward" on Sign in */
  icon?: IoniconName;
  /** which side of the label the icon sits; "left" for "+ Add expense" */
  iconPosition?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
}

const LABEL_COLOR: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.primaryLight,
  danger: colors.danger,
  ghost: colors.text,
};

/**
 * A reusable button.
 *
 * - `Pressable` is the modern press primitive (TouchableOpacity is legacy).
 * - The style prop can be a FUNCTION that receives `{ pressed }`, so we can
 *   give visual feedback without any state: a slight shrink plus a dim.
 * - `loading` swaps the label for a spinner AND disables presses, so a user
 *   cannot double-submit a form while a network request is in flight.
 * - The primary variant is a gradient with a glow (design refresh, lesson
 *   26); the glow is dropped while disabled so a greyed button looks grey.
 *   Secondary and danger are tints; ghost is a glass surface for the quiet
 *   option (a dialog's "Cancel").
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
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const labelColor = LABEL_COLOR[variant];
  const small = size === 'sm';

  const content = loading ? (
    <ActivityIndicator color={labelColor} />
  ) : (
    <View style={styles.row}>
      {icon && iconPosition === 'left' ? <Ionicons name={icon} size={small ? 16 : 20} color={labelColor} /> : null}
      <Text style={[styles.label, small && styles.labelSmall, { color: labelColor }]}>{title}</Text>
      {icon && iconPosition === 'right' ? <Ionicons name={icon} size={small ? 16 : 20} color={labelColor} /> : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.wrapper,
        variant === 'primary' && !isDisabled && styles.glow,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {variant === 'primary' ? (
        <Gradient style={[styles.base, small && styles.baseSmall]}>{content}</Gradient>
      ) : (
        <View style={[styles.base, small && styles.baseSmall, styles[variant]]}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: radius.lg },
  glow: { ...shadow.glow },
  base: {
    minHeight: 52,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  baseSmall: { minHeight: 38, paddingHorizontal: spacing.md, borderRadius: radius.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  secondary: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  danger: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger },
  ghost: { backgroundColor: colors.whiteFaint, borderWidth: 1, borderColor: colors.edgeHighlight },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
  label: { fontSize: typography.body, fontWeight: '700', letterSpacing: 0.2 },
  labelSmall: { fontSize: typography.small },
});
