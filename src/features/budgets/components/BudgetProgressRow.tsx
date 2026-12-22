import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency } from '@/utils/format';
import type { BudgetLine, BudgetStatus } from '../types';
import { useT } from '@/i18n';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Status colours are RESERVED for status. The bar borrows the category colour
 * while things are fine and switches to amber/red only when they are not, so
 * red always means "act". Each status also ships an icon and a word, never
 * colour alone (about 1 in 12 men cannot tell red from green).
 */
const STATUS_META: Record<BudgetStatus, { color: string; icon: IoniconName }> = {
  ok: { color: colors.success, icon: 'checkmark-circle' },
  warning: { color: colors.warning, icon: 'alert-circle' },
  over: { color: colors.danger, icon: 'close-circle' },
};

export function BudgetProgressRow({ line }: { line: BudgetLine }) {
  const t = useT();
  // The status WORD comes from the dictionary (lesson 35); colour and icon stay here.
  const status = {
    ...STATUS_META[line.status],
    word: { ok: t.budget.onTrack, warning: t.budget.closeToCap, over: t.budget.over }[line.status],
  };
  const fillColor = line.status === 'ok' ? line.color : status.color;
  const remainingText =
    line.remaining >= 0
      ? t.budget.left(formatCurrency(line.remaining))
      : t.budget.overBy(formatCurrency(-line.remaining));

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <Text style={styles.label} numberOfLines={1}>
          {line.label}
        </Text>
        <Text style={styles.amounts}>
          {formatCurrency(line.spent)} <Text style={styles.limit}>/ {formatCurrency(line.limit)}</Text>
        </Text>
      </View>
      <View style={styles.track}>
        {/* min() keeps a 150% month from drawing outside the track */}
        <View style={[styles.fill, { width: `${Math.min(line.percent, 100)}%`, backgroundColor: fillColor }]} />
      </View>
      <View style={styles.footer}>
        <Ionicons name={status.icon} size={14} color={status.color} />
        <Text style={[styles.status, { color: status.color }]}>
          {status.word} · {line.percent}%
        </Text>
        <Text style={styles.remaining}>{remainingText}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginBottom: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.xs },
  label: { flex: 1, fontSize: typography.body, fontWeight: '500', color: colors.text },
  amounts: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  limit: { color: colors.textMuted, fontWeight: '400' },
  track: { height: 8, borderRadius: radius.full, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  status: { fontSize: typography.small, fontWeight: '600', flex: 1 },
  remaining: { fontSize: typography.small, color: colors.textMuted },
});
