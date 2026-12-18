import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode, Ref } from 'react';
import { useState } from 'react';
import { Platform, StyleSheet, View, type TextInputProps } from 'react-native';
import { TextInput, type TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { FieldLabel } from './FieldLabel';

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
 * Design refresh (lesson 26): a focused field gets an accent RING (and on
 * iOS a soft shadow), and its label and icon light up. Fresh Light (lesson 27):
 * a white field with the track-coloured border, the ring in emerald. The ring is drawn by the wrapper View, not
 * by the TextInput: on Android, changing a secure (password) input's own
 * style while it is focused re-creates the native field and eats the
 * keyboard. The TextInput's style therefore never depends on focus.
 */
export interface TextFieldProps extends TextInputProps {
  label?: string;
  /** a small accent icon before the label */
  labelIcon?: IoniconName;
  error?: string;
  /** an icon inside the input at the left edge, e.g. mail / lock */
  leftIcon?: IoniconName;
  /** something small at the right edge of the input, e.g. the show/hide eye */
  rightAccessory?: ReactNode;
  /** show "12/200" under the field; needs `maxLength` */
  showCount?: boolean;
  /**
   * A handle on the input, so a form can chain fields: the previous field's "Next" key calls
   * `nextRef.current?.focus()`. React 19 passes `ref` as an ordinary prop, so it travels in
   * `inputProps` down to the TextInput with nothing else to do; this line only tells TypeScript.
   */
  ref?: Ref<TextInputRef>;
}

export function TextField({
  label,
  labelIcon,
  error,
  leftIcon,
  rightAccessory,
  showCount = false,
  style,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  const iconColor = error ? colors.danger : focused ? colors.primaryLight : colors.textMuted;
  const count = showCount && inputProps.maxLength ? `${inputProps.value?.length ?? 0}/${inputProps.maxLength}` : null;

  return (
    <View style={styles.wrapper}>
      {label ? <FieldLabel text={label} icon={labelIcon} active={focused} /> : null}
      <View style={[styles.ring, focused && !error && styles.ringFocused]}>
        {/* Screen `style` first, then the error border so an error always shows. */}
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
      {count && !error ? <Text style={styles.count}>{count}</Text> : null}
    </View>
  );
}

const RING = 1.5;

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  // The ring is always there (transparent at rest) so focusing never shifts layout.
  ring: { borderWidth: RING, borderColor: 'transparent', borderRadius: radius.lg + RING },
  // Found on device: adding `elevation` (part of shadow.glow) to the wrapper the moment a field
  // focuses makes Android re-create the view group and the EditText loses focus before the
  // keyboard opens. So the glow is iOS-only; Android gets the ring alone.
  ringFocused: { borderColor: colors.primary, ...(Platform.OS === 'ios' ? shadow.control : null) },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
    fontWeight: '600',
    color: colors.text,
    backgroundColor: colors.surface,
  },
  inputWithIcon: { paddingLeft: 48 },
  inputWithAccessory: { paddingRight: 48 },
  inputError: { borderColor: colors.danger },
  leftIcon: { position: 'absolute', left: spacing.md + RING, top: 0, bottom: 0, justifyContent: 'center' },
  accessory: { position: 'absolute', right: spacing.md + RING, top: 0, bottom: 0, justifyContent: 'center' },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
  count: { color: colors.textMuted, fontSize: 11, marginTop: spacing.xs, textAlign: 'right' },
});
