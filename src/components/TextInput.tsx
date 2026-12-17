import type { ComponentRef, Ref } from 'react';
// eslint-disable-next-line no-restricted-imports -- the one place the raw TextInput is allowed: this wraps it
import { StyleSheet, TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { fonts } from '@/theme';

/**
 * The app's TextInput (lesson 26, fonts): React Native's, with the app
 * typeface applied first. Inputs do not inherit from Text, so they need the
 * same treatment. `ref` travels inside `props` (React 19 passes it like any
 * other prop), so focus management through refs keeps working.
 */
/** What a ref to this input points at: use it for `useRef<TextInputRef>(null)` and `.focus()`. */
export type TextInputRef = ComponentRef<typeof RNTextInput>;

export function TextInput({ style, ...props }: TextInputProps & { ref?: Ref<TextInputRef> }) {
  return <RNTextInput {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: { fontFamily: fonts.family },
});
