// eslint-disable-next-line no-restricted-imports -- the one place the raw TextInput is allowed: this wraps it
import { StyleSheet, TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { fonts } from '@/theme';

/**
 * The app's TextInput (lesson 26, fonts): React Native's, with the app
 * typeface applied first. Inputs do not inherit from Text, so they need the
 * same treatment. `ref` travels inside `props` (React 19 passes it like any
 * other prop), so focus management through refs keeps working.
 */
export function TextInput({ style, ...props }: TextInputProps) {
  return <RNTextInput {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: { fontFamily: fonts.family },
});
