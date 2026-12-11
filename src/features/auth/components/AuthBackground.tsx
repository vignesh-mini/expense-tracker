import { Image, StyleSheet, View } from 'react-native';

// Metro bundles the image and hands us a numeric asset id; relative because assets/ sits outside src/.
const BACKGROUND = require('../../../../assets/auth-background.png');

/**
 * The designed background behind the auth screens: one painted image
 * (charcoal and slate with cool-blue sweeps and a dark dome), exported at
 * 1080 x 2160 so it stays sharp on any phone without weighing down the bundle.
 *
 * `resizeMode="cover"` scales it to fill whatever size the wrapper measures,
 * cropping a little at the edges on phones with a different aspect ratio;
 * the artwork keeps its important shapes near the centre and corners, so
 * the crop is never noticeable. `pointerEvents="none"` lets taps through.
 *
 * Why an image rather than the SVG layers it replaced? The designer's file
 * has soft, blurred transitions that would take dozens of gradient stops to
 * fake. When the art is the point, ship the art.
 */
export function AuthBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={BACKGROUND} style={styles.image} resizeMode="cover" accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
