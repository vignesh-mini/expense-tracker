/**
 * A bar chart drawn with react-native-svg. No charting library, about 150 lines.
 *
 * Why hand-rolled? Chart libraries hide the one idea worth learning: a chart
 * is just a SCALE (data value -> pixel) applied to rectangles. Once you can
 * write `y(value)`, every chart type is a variation on it.
 *
 * Design rules applied (explained in docs/11-dashboard-and-charts.md):
 *   - one series, one hue; the current period is emphasised, the rest dimmed
 *   - grid lines and axis text are recessive (muted colour, thin stroke)
 *   - the axis max is rounded to a "nice" number so labels read 0 / 500 / 1k
 *   - tapping a column shows the exact value (the mobile version of hover)
 */
import { useState } from 'react';
import { Pressable, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from '@/theme';
import { formatCompact } from '@/utils/format';

export interface BarChartPoint {
  key: string;
  /** short axis label, e.g. "7" or "Dec" */
  label: string;
  /** full name for the tooltip, e.g. "7 Dec 2025" */
  title: string;
  value: number;
}

interface BarChartProps {
  data: BarChartPoint[];
  /** the bar to emphasise (today / this month) */
  highlightKey?: string;
  height?: number;
  /** draw an x-axis label every n bars (31 day labels do not fit) */
  labelEvery?: number;
  /** dashed reference line, e.g. the daily average */
  referenceValue?: number;
  referenceLabel?: string;
  /** full-precision formatter for the tapped value */
  formatValue?: (value: number) => string;
}

const PAD = { top: 30, right: 8, bottom: 22, left: 40 };
const GRID_STEPS = 2;

/** 1234 -> 2000, 480 -> 500, 7 -> 10: a ceiling that gives round axis labels. */
function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude; // 1 .. 9.99
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

export function BarChart({
  data,
  highlightKey,
  height = 200,
  labelEvery = 1,
  referenceValue,
  referenceLabel = 'avg',
  formatValue = formatCompact,
}: BarChartProps) {
  // SVG needs pixel sizes, so we measure the container once it lays out.
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const plotWidth = Math.max(width - PAD.left - PAD.right, 0);
  const plotHeight = height - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;
  const maxValue = niceCeil(Math.max(0, ...data.map((d) => d.value), referenceValue ?? 0));
  const slot = data.length > 0 ? plotWidth / data.length : 0;
  const gap = Math.min(4, slot * 0.3);
  const barWidth = Math.max(slot - gap, 1);

  // THE scale: a value becomes a y pixel. SVG y grows downward, hence the subtraction.
  const y = (value: number) => baseline - (value / maxValue) * plotHeight;
  const x = (index: number) => PAD.left + index * slot + gap / 2;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  // One tap handler for the whole chart: work out which column was tapped
  // from the x coordinate. Simpler and more reliable than a target per bar.
  const onPress = (event: GestureResponderEvent) => {
    if (slot === 0) return;
    const index = Math.floor((event.nativeEvent.locationX - PAD.left) / slot);
    const point = data[index];
    setSelectedKey((current) => (point && current !== point.key ? point.key : null));
  };

  const selectedIndex = data.findIndex((d) => d.key === selectedKey);
  const selected = selectedIndex >= 0 ? data[selectedIndex] : undefined;
  const hasHighlight = data.some((d) => d.key === highlightKey);
  const dimOthers = hasHighlight || selected !== undefined;

  return (
    <Pressable onLayout={onLayout} onPress={onPress} style={{ height }} accessibilityLabel="Spending chart">
      {width > 0 ? (
        <Svg width={width} height={height}>
          {/* grid lines + y labels (recessive) */}
          {Array.from({ length: GRID_STEPS + 1 }, (_, i) => {
            const value = (maxValue / GRID_STEPS) * i;
            return (
              <G key={`grid-${i}`}>
                <Line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(value)}
                  y2={y(value)}
                  stroke={colors.border}
                  strokeWidth={1}
                />
                <SvgText x={PAD.left - 6} y={y(value) + 4} fontSize={10} fill={colors.textMuted} textAnchor="end">
                  {formatCompact(value)}
                </SvgText>
              </G>
            );
          })}

          {/* bars + x labels */}
          {data.map((point, i) => {
            const isHighlight = point.key === highlightKey;
            const emphasised = isHighlight || point.key === selectedKey;
            const barHeight = baseline - y(point.value);
            return (
              <G key={point.key}>
                {point.value > 0 ? (
                  <Rect
                    x={x(i)}
                    y={baseline - barHeight}
                    width={barWidth}
                    height={barHeight}
                    rx={Math.min(3, barWidth / 2)}
                    fill={colors.primary}
                    opacity={dimOthers && !emphasised ? 0.45 : 1}
                  />
                ) : null}
                {i % labelEvery === 0 ? (
                  <SvgText
                    x={x(i) + barWidth / 2}
                    y={height - 6}
                    fontSize={10}
                    fill={isHighlight ? colors.text : colors.textMuted}
                    fontWeight={isHighlight ? '700' : '400'}
                    textAnchor="middle"
                  >
                    {point.label}
                  </SvgText>
                ) : null}
              </G>
            );
          })}

          {/* dashed reference line */}
          {referenceValue !== undefined && referenceValue > 0 ? (
            <G>
              <Line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(referenceValue)}
                y2={y(referenceValue)}
                stroke={colors.textMuted}
                strokeWidth={1}
                strokeDasharray="4 3"
              />
              <SvgText
                x={width - PAD.right}
                y={y(referenceValue) - 4}
                fontSize={10}
                fill={colors.textMuted}
                textAnchor="end"
              >
                {`${referenceLabel} ${formatCompact(referenceValue)}`}
              </SvgText>
            </G>
          ) : null}

          {/* tooltip for the tapped column */}
          {selected ? (
            <Tooltip
              text={`${selected.title}: ${formatValue(selected.value)}`}
              anchorX={x(selectedIndex) + barWidth / 2}
              chartWidth={width}
            />
          ) : null}
        </Svg>
      ) : null}
    </Pressable>
  );
}

function Tooltip({ text, anchorX, chartWidth }: { text: string; anchorX: number; chartWidth: number }) {
  const boxWidth = text.length * 6.2 + 16; // rough text measure, good enough for a label
  const boxHeight = 22;
  // keep the box inside the chart even for the first and last columns
  const left = Math.min(Math.max(anchorX - boxWidth / 2, 2), chartWidth - boxWidth - 2);
  return (
    <G>
      <Rect x={left} y={4} width={boxWidth} height={boxHeight} rx={6} fill={colors.text} />
      <SvgText
        x={left + boxWidth / 2}
        y={4 + boxHeight / 2 + 4}
        fontSize={11}
        fontWeight="600"
        fill={colors.background}
        textAnchor="middle"
      >
        {text}
      </SvgText>
    </G>
  );
}
