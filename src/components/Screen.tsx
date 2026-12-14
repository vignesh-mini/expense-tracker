import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  /** Wrap content in a ScrollView (use for forms / long content). */
  scroll?: boolean;
  /** Add standard padding around the content. */
  padded?: boolean;
  /**
   * Which device edges to protect from the notch / home indicator.
   * Screens that sit under a navigation header do not need 'top';
   * screens above a tab bar do not need 'bottom'.
   */
  edges?: Edge[];
}

/**
 * Every screen in the app renders inside <Screen>. That gives us ONE place to
 * handle safe areas, background colour, keyboard avoidance and padding,
 * instead of repeating the same 4 wrappers in every file.
 */
export function Screen({ children, scroll = false, padded = true, edges = ['top', 'bottom'] }: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[padded && styles.padded, styles.scrollContent]}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      // iOS: also keep the focused field above the keyboard while typing.
      automaticallyAdjustKeyboardInsets
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, padded && styles.padded]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.fill} edges={edges}>
      {/*
        Shrink the screen by the keyboard's height on BOTH platforms. Android used to
        resize the window itself (adjustResize), but Android 15+ / edge-to-edge apps
        (forced since Expo SDK 54) draw behind the keyboard instead, so the window no
        longer resizes and the keyboard covers the focused input. With 'padding' the
        ScrollView gets shorter and the focused field scrolls into the visible part.
      */}
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.md },
  // Breathing room under the last field so it can scroll clear of the keyboard.
  scrollContent: { flexGrow: 1, paddingBottom: spacing.xl },
});
