import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing } from '@/theme';

/**
 * The wordmark and the tagline on the green auth panel.
 *
 * Until the rename to KaasuPlan this was a painted PNG ("Kanaku / Vazhaku").
 * Now it is TEXT in the app's own typeface, white "Kaasu" and gold "Plan", the
 * same two colours the old art used on the same dark ground: it scales with the
 * screen, needs no asset, and a screen reader reads it as one word.
 *
 * Lesson 27: no logo tile above it; the app icon the user tapped is the logo.
 */
export function AuthHeader() {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.wordmark} accessibilityRole="header" maxFontSizeMultiplier={1.2}>
        Kaasu<Text style={styles.gold}>Plan</Text>
      </Text>

      <Text style={styles.tagline}>
        Learn <Text style={styles.dot}>•</Text> Calculate <Text style={styles.dot}>•</Text> Grow
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', paddingTop: spacing.xl, paddingBottom: spacing.lg },
  // white text is allowed here: the auth panel is the hero green (lesson 27)
  wordmark: { color: colors.white, fontSize: 44, fontWeight: '800', letterSpacing: -0.5 },
  gold: { color: colors.setAside },
  tagline: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600', letterSpacing: 0.5, marginTop: spacing.xs },
  dot: { color: colors.setAside },
});
