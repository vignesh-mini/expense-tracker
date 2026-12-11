import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, shadow, spacing } from '@/theme';

// Metro bundles the image and hands us a numeric asset id; relative because assets/ sits outside src/.
const LOGO = require('../../../../assets/logo.png');

const GOLD = '#F5C518';
// A serif face for the wordmark, matching the logo's lettering. Both platforms ship one.
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });

/** Logo tile, "Kanaku / Vazhaku" wordmark with the gold swoosh, and the tagline. */
export function AuthHeader() {
  return (
    <View style={styles.wrapper}>
      <View style={styles.logoTile}>
        <Image source={LOGO} style={styles.logo} accessibilityLabel="Kanaku Vazhaku logo" />
      </View>

      <Text style={styles.kanaku}>Kanaku</Text>
      <Text style={styles.vazhaku}>Vazhaku</Text>
      {/* the swoosh under the wordmark: one cubic curve, round caps */}
      <Svg width={190} height={16} style={styles.swoosh}>
        <Path d="M 6 11 C 50 -1, 140 -1, 184 9" stroke={GOLD} strokeWidth={4} strokeLinecap="round" fill="none" />
      </Svg>

      <Text style={styles.tagline}>
        Learn <Text style={styles.dot}>•</Text> Calculate <Text style={styles.dot}>•</Text> Grow
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { alignItems: 'center', paddingTop: spacing.lg, paddingBottom: spacing.lg },
  logoTile: {
    width: 96,
    height: 96,
    borderRadius: 26,
    overflow: 'hidden',
    marginBottom: spacing.md,
    ...shadow.glow,
  },
  logo: { width: 96, height: 96 },
  kanaku: { fontFamily: SERIF, fontSize: 34, fontWeight: '700', color: colors.white, letterSpacing: 0.5 },
  vazhaku: { fontFamily: SERIF, fontSize: 34, fontWeight: '700', color: GOLD, letterSpacing: 0.5, marginTop: -6 },
  swoosh: { marginTop: -2 },
  tagline: { color: '#D5DCEA', fontSize: 13, letterSpacing: 0.5, marginTop: spacing.sm },
  dot: { color: colors.primary },
});
