import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * `extends TextInputProps` means our field accepts EVERYTHING a TextInput does
 * (keyboardType, secureTextEntry, autoCapitalize, ...) plus our own `label`,
 * `error`, `leftIcon` and `rightAccessory`. This "wrap a primitive, add a
 * little" pattern is how most design systems are built.
 *
 * Two looks from one component: with a `label` above (forms), or label-less
 * with a `leftIcon` and the placeholder doing the talking (the auth screens).
 *
 * Design refresh (lesson 26): the focused field lights up with the accent
 * border and a soft glow, so the eye always knows where typing goes. The
 * caller's own onFocus/onBlur still run; we only observe them.
 */
export interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string;
  /** an icon inside the input at the left edge, e.g. mail / lock */
  leftIcon?: IoniconName;
  /** something small at the right edge of the input, e.g. the show/hide eye */
  rightAccessory?: ReactNode;
}

export function TextField({
  label,
  error,
  leftIcon,
  rightAccessory,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const iconColor = error ? colors.danger : focused ? colors.primaryLight : colors.textMuted;

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, focused && styles.labelFocused]}>{label}</Text> : null}
      <View style={focused && !error ? styles.glow : null}>
        {/* Screen `style` first, then focus, then the error border so an error always shows. */}
        <TextInput
          placeholderTextColor={colors.textMuted}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            style,
            leftIcon ? styles.inputWithIcon : null,
            rightAccessory ? styles.inputWithAccessory : null,
            focused ? styles.inputFocused : null,
            error ? styles.inputError : null,
          ]}
          {...inputProps}
        />
        {/* Absolutely positioned so the input keeps its full-width tap target. */}
        {leftIcon ? (
          <View style={styles.leftIcon} pointerEvents="none">
            <Ionicons name={leftIcon} size={20} color={iconColor} />
          </View>
        ) : null}
        {rightAccessory ? <View style={styles.accessory}>{rightAccessory}</View> : null}
      </View>
      {/*
        Use a ternary, not `error && <Text/>`: if `error` were an empty string
        or 0, React Native would try to render that value as raw text.
      */}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  labelFocused: { color: colors.primaryLight },
  glow: { borderRadius: radius.lg, ...shadow.glow },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputWithIcon: { paddingLeft: 48 },
  inputWithAccessory: { paddingRight: 48 },
  inputFocused: { borderColor: colors.primary, backgroundColor: colors.surfaceSheen },
  inputError: { borderColor: colors.danger },
  leftIcon: { position: 'absolute', left: spacing.md, top: 0, bottom: 0, justifyContent: 'center' },
  accessory: { position: 'absolute', right: spacing.md, top: 0, bottom: 0, justifyContent: 'center' },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
