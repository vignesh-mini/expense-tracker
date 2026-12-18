/**
 * Cash flow by month (lesson 22). For each month: an outlined bar for money
 * IN and, beside it, a stacked bar for money OUT split into living spending
 * (bottom) and money set aside (top). Same scale idea as BarChart; the only
 * new trick is that a stacked segment starts where the one below it ends.
 *
 * Why outline for income? Three filled hues side by side would compete. The
 * outline reads as "the container", the filled stack as "what came out of it",
 * and the gap between them is the money that stayed.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/components/Text';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fonts, colors, spacing } from '@/theme';
import { formatCompact, formatCurrencyShort } from '@/utils/format';
import { niceCeil } from './scale';

export interface FlowChartPoint {
  key: string;
  /** short axis label, e.g. "Dec" */
  label: string;
  /** full name for the tooltip, e.g. "December 2026" */
  title: string;
  income: number;
  spent: number;
  setAside: number;
}

interface FlowChartProps {
  data: FlowChartPoint[];
  /** the month to emphasise (this month) */
  highlightKey?: string;
  height?: number;
}

const PAD = { top: 30, right: 8, bottom: 22, left: 40 };
const GRID_STEPS = 2;

export function FlowChart({ data, highlightKey, height = 200 }: FlowChartProps) {
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const plotWidth = Math.max(width - PAD.left - PAD.right, 0);
  const plotHeight = height - PAD.top - PAD.bottom;
  const baseline = PAD.top + plotHeight;
  const maxValue = niceCeil(Math.max(0, ...data.map((d) => Math.max(d.income, d.spent + d.setAside))));
  const slot = data.length > 0 ? plotWidth / data.length : 0;
  const gap = Math.min(8, slot * 0.25);
  // two bars per slot: income on the left, the out-stack on the right
  const barWidth = Math.max((slot - gap) / 2 - 1, 1);

  const y = (value: number) => baseline - (value / maxValue) * plotHeight;
  const xIn = (index: number) => PAD.left + index * slot + gap / 2;
  const xOut = (index: number) => xIn(index) + barWidth + 2;

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const onPress = (event: GestureResponderEvent) => {
    if (slot === 0) return;
    const index = Math.floor((event.nativeEvent.locationX - PAD.left) / slot);
    const point = data[index];
    setSelectedKey((current) => (point && current !== point.key ? point.key : null));
  };

  const selectedIndex = data.findIndex((d) => d.key === selectedKey);
  const selected = selectedIndex >= 0 ? data[selectedIndex] : undefined;
  const dimOthers = selected !== undefined;

  return (
    <View>
      <Pressable onLayout={onLayout} onPress={onPress} style={{ height }} accessibilityLabel="Cash flow by month">
        {width > 0 ? (
          <Svg width={width} height={height}>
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
                  <SvgText
                    fontFamily={fonts.family}
                    x={PAD.left - 6}
                    y={y(value) + 4}
                    fontSize={10}
                    fill={colors.textMuted}
                    textAnchor="end"
                  >
                    {formatCompact(value)}
                  </SvgText>
                </G>
              );
            })}

            {data.map((point, i) => {
              const isHighlight = point.key === highlightKey;
              const opacity = dimOthers && point.key !== selectedKey ? 0.45 : 1;
              const spentTop = y(point.spent);
              const stackTop = y(point.spent + point.setAside);
              return (
                <G key={point.key} opacity={opacity}>
                  {point.income > 0 ? (
                    <Rect
                      x={xIn(i)}
                      y={y(point.income)}
                      width={barWidth}
                      height={baseline - y(point.income)}
                      rx={2}
                      fill="none"
                      stroke={colors.primary}
                      strokeWidth={1.5}
                    />
                  ) : null}
                  {point.spent > 0 ? (
                    <Rect x={xOut(i)} y={spentTop} width={barWidth} height={baseline - spentTop} fill={colors.danger} />
                  ) : null}
                  {point.setAside > 0 ? (
                    <Rect
                      x={xOut(i)}
                      y={stackTop}
                      width={barWidth}
                      height={spentTop - stackTop}
                      fill={colors.setAside}
                    />
                  ) : null}
                  <SvgText
                    fontFamily={fonts.family}
                    x={xIn(i) + barWidth + 1}
                    y={height - 6}
                    fontSize={10}
                    fill={isHighlight ? colors.text : colors.textMuted}
                    fontWeight={isHighlight ? '700' : '400'}
                    textAnchor="middle"
                  >
                    {point.label}
                  </SvgText>
                </G>
              );
            })}

            {selected ? (
              <Tooltip
                text={`${selected.title} · in ${formatCurrencyShort(selected.income)} · out ${formatCurrencyShort(selected.spent + selected.setAside)}`}
                anchorX={xIn(selectedIndex) + barWidth + 1}
                chartWidth={width}
              />
            ) : null}
          </Svg>
        ) : null}
      </Pressable>
      <View style={styles.legend}>
        <LegendItem label="in" outline />
        <LegendItem label="spent" color={colors.danger} />
        <LegendItem label="set aside" color={colors.setAside} />
      </View>
    </View>
  );
}

function LegendItem({ label, color, outline }: { label: string; color?: string; outline?: boolean }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, outline ? styles.swatchOutline : { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function Tooltip({ text, anchorX, chartWidth }: { text: string; anchorX: number; chartWidth: number }) {
  const boxWidth = Math.min(text.length * 6.2 + 16, chartWidth - 4);
  const boxHeight = 22;
  const left = Math.min(Math.max(anchorX - boxWidth / 2, 2), chartWidth - boxWidth - 2);
  return (
    <G>
      <Rect x={left} y={4} width={boxWidth} height={boxHeight} rx={6} fill={colors.text} />
      <SvgText
        fontFamily={fonts.family}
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

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', gap: spacing.md, justifyContent: 'center', marginTop: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  swatchOutline: { borderWidth: 1.5, borderColor: colors.primary },
  legendText: { fontSize: 11, color: colors.textMuted },
});
