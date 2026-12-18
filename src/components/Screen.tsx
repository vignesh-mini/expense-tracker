import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  // eslint-disable-next-line no-restricted-imports -- only for TextInput.State (focus lookup), never rendered
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { layout, spacing } from '@/theme';
import { Gradient } from './Gradient';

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
   * Android only. How many px of this screen's body the keyboard actually covers.
   *
   * Whether Android resizes the window for the keyboard depends on the build: Expo Go (and
   * some devices) resize it, but an installed APK that is edge-to-edge (SDK 54+, Android 15+)
   * does NOT, so the keyboard simply sits on top of the form and hides the field. Instead of
   * guessing which case we are in, MEASURE it: compare the bottom of our body with the top of
   * the keyboard. If the window already resized the overlap is 0 and we add nothing (no double
   * shrink, so no flicker); if it did not, we pad the body by exactly the covered amount, which
   * shrinks the ScrollView and lets the reveal below lift the focused field above the keyboard.
   */
  const bodyRef = useRef<ComponentRef<typeof View>>(null);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0);
  // Top edge of the open keyboard in window coordinates; null while it is closed.
  const keyboardTop = useRef<number | null>(null);

  // The padding is INSIDE the body, so applying it does not move the body's own box: measuring again
  // gives the same answer (no feedback loop). If Android resizes the window a moment after the
  // keyboard event, the body shrinks, onLayout fires, and this drops the padding back to 0.
  const measureOverlap = useCallback(() => {
    const top = keyboardTop.current;
    if (top === null) return;
    bodyRef.current?.measureInWindow((_x, y, _w, h) => {
      setKeyboardOverlap(Math.max(0, Math.round(y + h - top)));
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardTop.current = event.endCoordinates.screenY;
      // One frame later so a window resize (if any) has laid out before we measure.
      requestAnimationFrame(measureOverlap);
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      keyboardTop.current = null;
      setKeyboardOverlap(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [measureOverlap]);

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

  const content = scroll ? (
    <ScrollView
      ref={scrollRef}
      onScroll={(event) => {
        offsetY.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      // Android only (iOS adjusts its insets natively, below). onLayout fires AFTER the
      // KeyboardAvoidingView has shrunk the viewport, the one moment a measurement is
      // trustworthy. Exactly one reveal per layout: a second trigger (the old 100 ms timer)
      // measured mid-animation and overshot, which showed as a two-step jump on device.
      onLayout={() => {
        if (Platform.OS === 'android' && Keyboard.isVisible()) requestAnimationFrame(revealFocusedInput);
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
    // Each screen paints its own page background (lesson 26 fix; a flat colour since lesson 27): the native stack keeps the
    // previous screen mounted underneath a pushed one, so a transparent screen would show the
    // list through the form. Opaque here, and the root gradient in App.tsx only backs the tab bar.
    <Gradient tone="page" direction="vertical" style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={edges}>
        {/*
        iOS only. Measured on device (lesson 26): on Android with Expo SDK 58 the window already
        resizes for the keyboard (the ScrollView ends exactly at the keyboard's top with no help),
        and adding 'padding' on top of that shrank the viewport TWICE for a frame, which made the
        native ScrollView fling the focused field ~600px up and leave it there: the "flicker" on
        every tap. With no behavior the KeyboardAvoidingView is a plain View on Android.
      */}
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View ref={bodyRef} onLayout={measureOverlap} style={[styles.fill, { paddingBottom: keyboardOverlap }]}>
            {content}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Gradient>
  );
}

const styles = StyleSheet.create({
  // Transparent so the page gradient wrapping each screen shows through its safe areas.
  fill: { flex: 1, backgroundColor: 'transparent' },
  // Fresh Light (spec 6.1): 18px at the sides, 16 top and bottom.
  padded: { paddingHorizontal: layout.screenX, paddingVertical: spacing.md },
  // Breathing room under the last field so it can scroll clear of the keyboard.
  scrollContent: { flexGrow: 1, paddingBottom: spacing.xl },
});
