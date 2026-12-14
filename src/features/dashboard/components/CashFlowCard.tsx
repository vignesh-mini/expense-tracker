import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import type { CashFlow } from '@/features/expenses/selectors';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';

interface CashFlowCardProps {
  flow: CashFlow;
  onAddIncome: () => void;
}

/**
 * In, out, and what was left: the three numbers a month is judged by. The
 * bar underneath splits income into the spent share and the saved share;
 * when spending beat income the whole bar turns red, which is the one
 * situation that should never look calm.
 */
export function CashFlowCard({ flow, onAddIncome }: CashFlowCardProps) {
  const overspent = flow.net < 0;
  const spentShare = flow.income > 0 ? Math.min(flow.spent / flow.income, 1) : 0;

  return (
    <Card title="Cash flow" action={{ label: 'Add income', onPress: onAddIncome }}>
      <View style={styles.columns}>
        <Stat label="In" value={flow.income} color={colors.success} />
        <Stat label="Out" value={flow.spent} color={colors.text} />
        <Stat
          label={overspent ? 'Overspent' : 'Saved'}
          value={Math.abs(flow.net)}
          color={overspent ? colors.danger : colors.primaryLight}
          hint={flow.savingsRate !== null ? `${Math.abs(flow.savingsRate)}% of income` : undefined}
        />
      </View>

      {flow.income > 0 ? (
        <View style={styles.track} accessibilityLabel={`${Math.round(spentShare * 100)} percent of income spent`}>
          <View style={[styles.spent, { flex: spentShare }, overspent && styles.spentOver]} />
          {!overspent ? <View style={[styles.saved, { flex: 1 - spentShare }]} /> : null}
        </View>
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
  saved: { backgroundColor: colors.success },
  hint: { fontSize: typography.small, color: colors.textMuted },
});
