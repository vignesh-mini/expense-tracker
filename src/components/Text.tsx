// eslint-disable-next-line no-restricted-imports -- the one place the raw Text is allowed: this wraps it
import { StyleSheet, Text as RNText, type TextProps } from 'react-native';
import { fonts } from '@/theme';

/**
 * The app's Text (lesson 26, fonts). Identical to React Native's, with the
 * app typeface applied first so every `fontWeight` in every stylesheet keeps
 * working: Manrope is loaded as ONE family with several faces (App.tsx), and
 * React Native picks the face from `fontWeight`, exactly as it does for the
 * system font.
 *
 * Why a wrapper and not a global default: React Native has no supported way
 * to set a default font on the new architecture (`Text.defaultProps` is
 * gone), so the import is the switch. ESLint forbids importing `Text` from
 * 'react-native' anywhere else, which keeps the rule from eroding.
 */
/**
 * `maxFontSizeMultiplier` (lesson 32): the phone's font-size setting scales
 * text, which is right, but at 200% a hero amount or a tab label overflows its
 * box. 1.6 keeps large settings readable without breaking layouts; a caller
 * that can grow (a paragraph) may pass its own value, since props come last.
 */
export function Text({ style, ...props }: TextProps) {
  return <RNText maxFontSizeMultiplier={1.6} {...props} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({
  base: { fontFamily: fonts.family },
});
