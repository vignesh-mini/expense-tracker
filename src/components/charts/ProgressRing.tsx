import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from '@/components/Text';
import { chart, colors } from '@/theme';

interface ProgressRingProps {
  /** 0-100 */
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
}

/**
 * A progress ring (Fresh Light spec 8.5): a track circle and a progress arc,
 * round caps, starting at 12 o'clock, with the percentage in the middle.
 *
 * The trick is `strokeDasharray`: draw the circle's outline as ONE dash as long
 * as the progress and one gap as long as the rest. The circumference is 2πr,
 * so 9% of it is the dash. SVG starts a circle at 3 o'clock, hence the -90°
 * rotation about the centre.
 */
export function ProgressRing({ percent, size = 52, stroke = 6, color = colors.primary }: ProgressRingProps) {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(percent, 100));
  const dash = (clamped / 100) * circumference;
  const c = size / 2;

  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${clamped} percent`}>
      <Svg width={size} height={size}>
        <Circle cx={c} cy={c} r={r} stroke={chart.track} strokeWidth={stroke} fill="none" />
        {clamped > 0 ? (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={styles.label}>{clamped}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, fontWeight: '800', color: colors.text },
});
