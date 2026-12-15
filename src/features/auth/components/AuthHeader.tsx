import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing } from '@/theme';

// Metro bundles the image and hands us a numeric asset id; relative because assets/ sits outside src/.
const WORDMARK = require('../../../../assets/wordmark.png');

/**
 * The designed "Kanaku / Vazhaku" wordmark (a transparent PNG with white and
 * gold letters, so it needs the green panel behind it) and the tagline.
 *
 * Lesson 27: the logo tile above it is gone. The logo already spells the name,
 * so the screen said "Kanaku Vazhaku" twice in a row; the logo is the app icon
 * the user tapped to get here anyway. Dropping it lifts the form ~100px.
 */
export function AuthHeader() {
  return (
    <View style={styles.wrapper}>
      <Image source={WORDMARK} style={styles.wordmark} resizeMode="contain" accessibilityLabel="Kanaku Vazhaku" />

      <Text style={styles.tagline}>
        Learn <Text style={styles.dot}>•</Text> Calculate <Text style={styles.dot}>•</Text> Grow
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', paddingTop: spacing.lg, paddingBottom: spacing.lg },
  // the source is 740 x 336, so keep the 2.2 : 1 ratio
  wordmark: { width: 240, height: 109 },
  tagline: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600', letterSpacing: 0.5, marginTop: spacing.xs },
  dot: { color: colors.setAside },
});
