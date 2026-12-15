import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { Card } from '@/components/Card';
import type { CashFlow } from '@/features/expenses/cashFlow';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';

interface CashFlowCardProps {
  flow: CashFlow;
  onAddIncome: () => void;
}

/**
 * In, out, and what was kept (lesson 21). "Saved" is income minus living
 * expenses, split into money set aside on purpose (savings, investments)
 * and money simply left over. The bar splits income the same three ways;
 * when living expenses alone beat income, it turns red.
 */
export function CashFlowCard({ flow, onAddIncome }: CashFlowCardProps) {
  const overspent = flow.saved < 0;
  const share = (value: number) => (flow.income > 0 ? Math.max(0, Math.min(value / flow.income, 1)) : 0);
  const spentShare = share(flow.spent);
  const setAsideShare = Math.min(share(flow.setAside), 1 - spentShare);
  const leftShare = Math.max(0, 1 - spentShare - setAsideShare);

  const savedHint =
    flow.left >= 0
      ? `set aside ${formatCurrency(flow.setAside)} · left ${formatCurrency(flow.left)}`
      : `set aside ${formatCurrency(flow.setAside)} · short by ${formatCurrency(-flow.left)}`;

  return (
    <Card title="Cash flow" action={{ label: 'Add income', onPress: onAddIncome }}>
      <View style={styles.columns}>
        <Stat label="In" value={flow.income} color={colors.success} />
        <Stat label="Spent" value={flow.spent} color={colors.text} hint="living expenses" />
        <Stat
          label={overspent ? 'Overspent' : 'Saved'}
          value={Math.abs(flow.saved)}
          color={overspent ? colors.danger : colors.primaryLight}
          hint={flow.savingsRate !== null ? `${Math.abs(flow.savingsRate)}% of income` : undefined}
        />
      </View>

      {flow.income > 0 ? (
        <>
          <View style={styles.track} accessibilityLabel={`${Math.round(spentShare * 100)} percent of income spent`}>
            <View style={[styles.spent, { flex: spentShare }, overspent && styles.spentOver]} />
            {setAsideShare > 0 ? <View style={[styles.setAside, { flex: setAsideShare }]} /> : null}
            {leftShare > 0 ? <View style={[styles.left, { flex: leftShare }]} /> : null}
          </View>
          <Text style={styles.legend}>{overspent ? `living expenses alone exceed income` : savedHint}</Text>
        </>
      ) : (
        <Text style={styles.hint}>No income recorded this period. Add your salary to see what you saved.</Text>
      )}
    </Card>
  );
}

function Stat({ label, value, color, hint }: { label: string; value: number; color: string; hint?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
      {hint ? <Text style={styles.statHint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  stat: { flex: 1 },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statValue: { fontSize: typography.heading, fontWeight: '700', marginTop: 2 },
  statHint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  track: {
    flexDirection: 'row',
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  spent: { backgroundColor: colors.primary },
  spentOver: { backgroundColor: colors.danger },
  setAside: { backgroundColor: colors.success },
  left: { backgroundColor: colors.surfaceElevated },
  legend: { fontSize: 11, color: colors.textMuted, marginTop: spacing.xs },
  hint: { fontSize: typography.small, color: colors.textMuted },
});
