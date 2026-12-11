import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radius, spacing, typography } from '@/theme';
import { PrimaryGradient } from './PrimaryGradient';

/** primary = gradient, secondary = accent outline, danger = red outline, ghost = neutral raised surface */
export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type Variant = ButtonVariant;
type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  /** an icon after the label, e.g. "arrow-forward" on Sign in */
  icon?: IoniconName;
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
 *   give visual feedback without any state.
 * - `loading` swaps the label for a spinner AND disables presses, so a user
 *   cannot double-submit a form while a network request is in flight.
 * - The primary variant is a gradient. The Pressable clips (overflow hidden),
 *   the gradient fills it; secondary and danger are outlined on a tint; ghost
 *   is a neutral raised surface for the quiet option (a dialog's "Cancel").
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const labelColor = LABEL_COLOR[variant];

  const content = loading ? (
    <ActivityIndicator color={labelColor} />
  ) : (
    <View style={styles.row}>
      <Text style={[styles.label, { color: labelColor }]}>{title}</Text>
      {icon ? <Ionicons name={icon} size={20} color={labelColor} /> : null}
    </View>
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [styles.wrapper, pressed && styles.pressed, isDisabled && styles.disabled, style]}
    >
      {variant === 'primary' ? (
        <PrimaryGradient style={styles.base}>{content}</PrimaryGradient>
      ) : (
        <View style={[styles.base, styles[variant]]}>{content}</View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { borderRadius: radius.md, overflow: 'hidden' },
  base: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  secondary: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  danger: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger },
  ghost: { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.edgeHighlight },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  label: { fontSize: typography.body, fontWeight: '600' },
});
