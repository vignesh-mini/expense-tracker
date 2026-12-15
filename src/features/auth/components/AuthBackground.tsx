import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/theme';

/**
 * The backdrop behind the auth screens.
 *
 * Lesson 26 shipped a painted dark image here. Fresh Light (lesson 27) has no
 * dark pages, so the backdrop is now a hero-green panel across the top, with
 * the same two decorative rings as Home's balance card. The logo and the
 * wordmark (white "Kanaku", gold "Vazhaku": art made for a dark ground) sit on
 * the panel; the white form card overlaps its lower edge onto the pale page.
 * `pointerEvents="none"` lets taps through; the rings are hidden from screen readers.
 */
export function AuthBackground() {
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.panel}>
        <View style={[styles.ring, styles.ringOuter]} />
        <View style={[styles.ring, styles.ringInner]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    // the header (wordmark + tagline) is ~200px; the card overlaps the last ~60
    height: 270,
    backgroundColor: colors.hero,
    borderBottomLeftRadius: radius.hero,
    borderBottomRightRadius: radius.hero,
    overflow: 'hidden',
  },
  ring: { position: 'absolute', borderRadius: radius.full, borderColor: colors.whiteFaint },
  ringOuter: { width: 260, height: 260, top: -90, right: -90, borderWidth: 34 },
  ringInner: { width: 96, height: 96, top: -8, right: -8, borderWidth: 14 },
});
