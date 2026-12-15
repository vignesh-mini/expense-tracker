import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, shadow, spacing } from '@/theme';

// Metro bundles the images and hands us numeric asset ids; relative because assets/ sits outside src/.
const LOGO = require('../../../../assets/logo.png');
const WORDMARK = require('../../../../assets/wordmark.png');

/**
 * Logo tile, the designed "Kanaku / Vazhaku" wordmark (a transparent PNG,
 * so it sits on any background) and the tagline.
 */
export function AuthHeader() {
  return (
    <View style={styles.wrapper}>
      <View style={styles.logoTile}>
        <Image source={LOGO} style={styles.logo} accessibilityLabel="Kanaku Vazhaku logo" />
      </View>

      <Image source={WORDMARK} style={styles.wordmark} resizeMode="contain" accessibilityLabel="Kanaku Vazhaku" />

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
    marginBottom: spacing.sm,
    ...shadow.glow,
  },
  logo: { width: 96, height: 96 },
  // the source is 740 x 336, so keep the 2.2 : 1 ratio
  wordmark: { width: 220, height: 100 },
  tagline: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600', letterSpacing: 0.5, marginTop: spacing.xs },
  dot: { color: colors.setAside },
});
