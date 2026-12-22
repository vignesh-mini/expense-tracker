import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { toFlowBar, type CashFlow } from '@/features/expenses/cashFlow';
import { chart, colors, radius, shadow, type } from '@/theme';
import { formatCurrency } from '@/utils/format';
import { useT } from '@/i18n';

interface CashFlowCardProps {
  flow: CashFlow;
  onAddIncome: () => void;
}

/**
 * Money in, and where it went (lesson 21, drawn to Fresh Light spec 8.10).
 * The big number is income; the bar splits it three ways, Spent (red), Set
 * aside (amber) and Left (emerald), and the legend names each one with its
 * amount, so colour is never the only signal (spec 11.4).
 *
 * The widths come from the pure `toFlowBar` (cashFlow.ts, tested): Spent and
 * Set aside are rounded percentages and Left takes the rest, so the bar is
 * always exactly full. With no income the bar is one empty grey track and the
 * legend shows dashes.
 */
export function CashFlowCard({ flow, onAddIncome }: CashFlowCardProps) {
  const t = useT();
  const bar = toFlowBar(flow);
  const short = flow.left < 0;
  const value = (amount: number) => (bar ? formatCurrency(amount) : '—');

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.topText}>
          <Text style={styles.label}>{t.insights.moneyIn}</Text>
          <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {formatCurrency(flow.income)}
          </Text>
        </View>
        <Pressable
          onPress={onAddIncome}
          hitSlop={{ top: 4, bottom: 4 }}
          style={({ pressed }) => [styles.addIncome, pressed && styles.addIncomePressed]}
          accessibilityRole="button"
        >
          <Text style={styles.addIncomeText}>{t.insights.addIncome}</Text>
        </Pressable>
      </View>

      <View
        style={styles.bar}
        accessible
        accessibilityLabel={bar ? t.insights.barLabel(bar.spent, bar.setAside, bar.left) : t.insights.noIncome}
      >
        {bar ? (
          <>
            {bar.spent > 0 ? (
              <View style={[styles.segment, { flex: bar.spent, backgroundColor: colors.danger }]} />
            ) : null}
            {bar.setAside > 0 ? (
              <View style={[styles.segment, { flex: bar.setAside, backgroundColor: colors.setAside }]} />
            ) : null}
            {bar.left > 0 ? (
              <View style={[styles.segment, { flex: bar.left, backgroundColor: colors.primary }]} />
            ) : null}
          </>
        ) : (
          <View style={[styles.segment, styles.empty]} />
        )}
      </View>

      <View style={styles.legend}>
        <LegendItem label={t.insights.spent} dot={colors.danger} value={value(flow.spent)} />
        <LegendItem label={t.insights.setAside} dot={colors.setAside} value={value(flow.setAside)} />
        <LegendItem
          label={short ? t.insights.short : t.insights.left}
          dot={short ? colors.danger : colors.primary}
          value={value(Math.abs(flow.left))}
          color={short ? colors.danger : undefined}
        />
      </View>
    </View>
  );
}

function LegendItem({ label, dot, value, color }: { label: string; dot: string; value: string; color?: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={styles.legendHead}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <Text style={styles.legendLabel} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={[styles.legendValue, color ? { color } : null]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    padding: 18,
    marginBottom: 14,
    ...shadow.card,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  topText: { flex: 1 },
  label: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted },
  amount: { ...type.amountXL, color: colors.text, marginTop: 2 },
  addIncome: {
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  addIncomePressed: { backgroundColor: colors.primarySoftPressed },
  addIncomeText: { fontSize: 12.5, fontWeight: '800', color: colors.primaryLight },
  // 14px high, 3px gaps, every segment fully round (spec 8.10).
  bar: { flexDirection: 'row', height: 14, gap: 3, marginTop: 16 },
  segment: { height: '100%', borderRadius: radius.full },
  empty: { flex: 1, backgroundColor: chart.track },
  legend: { flexDirection: 'row', marginTop: 14, gap: 8 },
  legendItem: { flex: 1 },
  legendHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { ...type.label, color: colors.textMuted, flexShrink: 1 },
  legendValue: { ...type.legendAmount, color: colors.text, marginTop: 3 },
});
