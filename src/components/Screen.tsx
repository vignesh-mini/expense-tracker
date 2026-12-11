import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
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
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, padded && styles.padded]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.fill} edges={edges}>
      {/* iOS pushes content up when the keyboard opens; Android resizes the window itself. */}
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  padded: { padding: spacing.md },
  scrollContent: { flexGrow: 1 },
});
