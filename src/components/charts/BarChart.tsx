/**
 * A bar chart drawn with react-native-svg. No charting library, about 120 lines.
 *
 * Why hand-rolled? Chart libraries hide the one idea worth learning: a chart
 * is just a SCALE (data value -> pixel) applied to rectangles. Once you can
 * write `height(value)`, every chart type is a variation on it.
 *
 * Fresh Light (lesson 27, spec 8.12) simplified it further:
 *   - no y axis or grid: the card header carries the average, a tap the exact value
 *   - bars grow from the baseline, fully rounded, at least 6px high, so an
 *     empty day is a small pill and the row reads as a timeline
 *   - ONE bar is emphasised, the highest, in the "spent" red; the rest are a
 *     pale green (decorative: every value is also available as text)
 *   - a dashed average line sits BEHIND the bars
 * The geometry (barHeight, isDayTick) is pure and tested in charts/scale.ts.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { Text } from '@/components/Text';
import { chart, colors, type } from '@/theme';
import { barHeight } from './scale';

export interface BarChartPoint {
  key: string;
  /** x-axis label, or null to leave that slot unlabelled */
  label: string | null;
  /** full name for the tapped value, e.g. "7 Dec" */
  title: string;
  value: number;
}

interface BarChartProps {
  data: BarChartPoint[];
  /** dashed reference line, e.g. the daily average */
  average?: number;
  /** called with the tapped bar (or null when the same bar is tapped again) */
  onSelect?: (point: BarChartPoint | null) => void;
  /** spoken instead of 31 separate bars (spec 11.4) */
  accessibilityLabel: string;
}

const PLOT = 110;
const GAP = 6;
const MIN_BAR = 6;
const AXIS = 20;

export function BarChart({ data, average, onSelect, accessibilityLabel }: BarChartProps) {
  // SVG needs pixel sizes, so we measure the container once it lays out.
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const highest = Math.max(0, ...data.map((d) => d.value));
  const slot = data.length > 0 ? width / data.length : 0;
  const barWidth = Math.max(slot - Math.min(GAP, slot * 0.4), 1);
  const x = (index: number) => index * slot + (slot - barWidth) / 2;
  // The peak is the first slot holding the highest value; nothing is a peak in an empty period.
  const peakIndex = highest > 0 ? data.findIndex((d) => d.value === highest) : -1;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  // One tap handler for the whole chart: work out which column was tapped
  // from the x coordinate. Simpler and more reliable than a target per bar.
  const onPress = (event: GestureResponderEvent) => {
    if (slot === 0) return;
    const point = data[Math.floor(event.nativeEvent.locationX / slot)];
    const next = point && point.key !== selectedKey ? point : null;
    setSelectedKey(next?.key ?? null);
    onSelect?.(next);
  };

  const avgY = average && highest > 0 ? PLOT - barHeight(average, highest, PLOT, 0) : null;

  return (
    <Pressable onLayout={onLayout} onPress={onPress} accessibilityLabel={accessibilityLabel}>
      <View style={styles.plot}>
        {width > 0 ? (
          <Svg width={width} height={PLOT}>
            {avgY !== null ? (
              <Line
                x1={0}
                x2={width}
                y1={avgY}
                y2={avgY}
                stroke={chart.avgLine}
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
            ) : null}
            {data.map((point, i) => {
              const h = barHeight(point.value, highest, PLOT, MIN_BAR);
              const faded = selectedKey !== null && point.key !== selectedKey;
              return (
                <Rect
                  key={point.key}
                  x={x(i)}
                  y={PLOT - h}
                  width={barWidth}
                  height={h}
                  rx={Math.min(barWidth / 2, h / 2)}
                  fill={i === peakIndex ? chart.peak : chart.bar}
                  opacity={faded ? 0.45 : 1}
                />
              );
            })}
          </Svg>
        ) : null}
      </View>
      {/* Axis labels as Text (not SvgText) so they get Manrope and tabular figures. */}
      <View style={styles.axis}>
        {width > 0
          ? data.map((point, i) =>
              point.label ? (
                <Text key={point.key} style={[styles.axisLabel, { left: x(i) + barWidth / 2 - 15 }]}>
                  {point.label}
                </Text>
              ) : null,
            )
          : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  plot: { height: PLOT },
  axis: { height: AXIS },
  axisLabel: {
    ...type.axis,
    position: 'absolute',
    top: 6,
    width: 30,
    textAlign: 'center',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
