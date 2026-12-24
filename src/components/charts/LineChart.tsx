/**
 * A line chart drawn with react-native-svg (lesson 45), the BarChart's sibling.
 * One idea again: a SCALE (lineScale in scale.ts, pure and tested) turns each
 * value into a y; x is just the slot's centre. A line, not bars, because net
 * worth is a LEVEL you move along, and it may sit below zero, where a bar from
 * the baseline would point down and read as spending.
 *
 *   - a dashed zero line when the values cross zero
 *   - a dot on every month, a bigger one on the tapped month
 *   - one tap handler for the whole chart (the slot under the finger), like BarChart
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { Text } from '@/components/Text';
import { chart, colors, type } from '@/theme';
import type { BarChartPoint } from './BarChart';
import { lineScale } from './scale';

interface LineChartProps {
  /** the same point shape as BarChart: key, axis label (or null), title, value */
  data: BarChartPoint[];
  onSelect?: (point: BarChartPoint | null) => void;
  /** spoken instead of every point */
  accessibilityLabel: string;
}

const PLOT = 120;
const AXIS = 20;

export function LineChart({ data, onSelect, accessibilityLabel }: LineChartProps) {
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const slot = data.length > 0 ? width / data.length : 0;
  const x = (index: number) => index * slot + slot / 2;
  const { y, zeroY } = lineScale(
    data.map((point) => point.value),
    PLOT,
  );

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const onPress = (event: GestureResponderEvent) => {
    if (slot === 0) return;
    const point = data[Math.floor(event.nativeEvent.locationX / slot)];
    const next = point && point.key !== selectedKey ? point : null;
    setSelectedKey(next?.key ?? null);
    onSelect?.(next);
  };

  return (
    <Pressable onLayout={onLayout} onPress={onPress} accessibilityLabel={accessibilityLabel}>
      <View style={styles.plot}>
        {width > 0 && data.length > 0 ? (
          <Svg width={width} height={PLOT}>
            {zeroY !== null ? (
              <Line
                x1={0}
                x2={width}
                y1={zeroY}
                y2={zeroY}
                stroke={chart.avgLine}
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
            ) : null}
            {data.length > 1 ? (
              <Polyline
                points={data.map((point, i) => `${x(i)},${y(point.value)}`).join(' ')}
                fill="none"
                stroke={chart.line}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {data.map((point, i) => {
              const selected = point.key === selectedKey;
              return (
                <Circle
                  key={point.key}
                  cx={x(i)}
                  cy={y(point.value)}
                  r={selected ? 6 : 3.5}
                  fill={point.value < 0 ? chart.peak : chart.line}
                  stroke={colors.surface}
                  strokeWidth={selected ? 2 : 0}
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
                <Text key={point.key} style={[styles.axisLabel, { left: x(i) - 15 }]}>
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
