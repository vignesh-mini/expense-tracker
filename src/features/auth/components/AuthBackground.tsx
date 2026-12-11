import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

/**
 * The decorative sweeps behind the auth screens: two curved bands falling
 * from the top-right corner, a pale steel-blue one and a cyan-to-indigo one,
 * both fading to nothing. Drawn as SVG paths with gradient fills so they
 * stay crisp at any screen size; the curves are cubic Béziers whose control
 * points are fractions of the screen, so the shape scales with the device.
 *
 * `pointerEvents="none"` lets taps pass through to whatever sits on top.
 */
export function AuthBackground() {
  const { width: w, height: h } = useWindowDimensions();

  const pale = `M ${w * 0.38} 0 L ${w} 0 L ${w} ${h * 0.62} C ${w * 0.8} ${h * 0.52}, ${w * 0.5} ${h * 0.32}, ${w * 0.38} 0 Z`;
  const blue = `M ${w * 0.7} 0 L ${w} 0 L ${w} ${h * 0.82} C ${w * 0.9} ${h * 0.62}, ${w * 0.68} ${h * 0.38}, ${w * 0.7} 0 Z`;

  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="pale" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#D6E0F2" stopOpacity="0.55" />
          <Stop offset="1" stopColor="#3B5C8F" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="blue" x1="0" y1="0" x2="0.4" y2="1">
          <Stop offset="0" stopColor="#37B6E9" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#4B4CED" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={pale} fill="url(#pale)" />
      <Path d={blue} fill="url(#blue)" />
    </Svg>
  );
}
