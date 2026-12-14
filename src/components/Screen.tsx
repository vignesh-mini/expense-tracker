import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { spacing } from '@/theme';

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
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offsetY = useRef(0);

  /**
   * Scroll the focused input into the visible part of the ScrollView.
   * Android does NOT do this for us once the app is edge-to-edge, so we measure
   * both rectangles in window coordinates and scroll by the difference.
   */
  const revealFocusedInput = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput?.();
    const scrollView = scrollRef.current;
    if (!input || !scrollView) return;
    scrollView.measureInWindow((_sx, sy, _sw, sh) => {
      input.measureInWindow((_ix, iy, _iw, ih) => {
        const margin = spacing.lg;
        const hiddenBelow = iy + ih + margin - (sy + sh);
        const hiddenAbove = sy + margin - iy;
        if (hiddenBelow > 0) scrollView.scrollTo({ y: offsetY.current + hiddenBelow, animated: true });
        else if (hiddenAbove > 0)
          scrollView.scrollTo({ y: Math.max(0, offsetY.current - hiddenAbove), animated: true });
      });
    });
  }, []);

  // Keyboard just opened: wait a beat for the shrunken layout, then reveal the field.
  useEffect(() => {
    if (!scroll) return;
    const sub = Keyboard.addListener('keyboardDidShow', () => setTimeout(revealFocusedInput, 100));
    return () => sub.remove();
  }, [scroll, revealFocusedInput]);

  const content = scroll ? (
    <ScrollView
      ref={scrollRef}
      onScroll={(event) => {
        offsetY.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      // The viewport changes size when the keyboard (dis)appears; re-check the focused field then too.
      onLayout={() => {
        if (Keyboard.isVisible()) revealFocusedInput();
      }}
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
  // Transparent since the design refresh (lesson 26): the page gradient is drawn once in App.tsx.
  fill: { flex: 1, backgroundColor: 'transparent' },
  padded: { padding: spacing.md },
  // Breathing room under the last field so it can scroll clear of the keyboard.
  scrollContent: { flexGrow: 1, paddingBottom: spacing.xl },
});
