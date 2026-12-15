import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectLoansLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDate, todayISO } from '@/utils/format';
import type { LoanSummary } from '../math';
import { selectDebtTotals, selectLoanSummaries } from '../selectors';
import { LOAN_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Loans'>;

/** Two lists, "I owe" and "Owed to me", each with its total; settled loans at the bottom. */
export function LoansScreen({ navigation }: Props) {
  const today = todayISO();
  const summaries = useAppSelector((state) => selectLoanSummaries(state, today));
  const totals = useAppSelector((state) => selectDebtTotals(state, today));

  const open = summaries.filter((s) => !s.loan.closed && s.remaining > 0);
  const owed = open.filter((s) => s.loan.direction === 'owed');
  const lent = open.filter((s) => s.loan.direction === 'lent');
  const settled = summaries.filter((s) => s.loan.closed || s.remaining === 0);

  const openDetail = (id: string) => navigation.navigate('LoanDetail', { loanId: id });

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
  const loading = useAppSelector(selectLoansLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.totals}>
        <TotalTile label="I owe" value={totals.owed} color={colors.danger} />
        <TotalTile label="Owed to me" value={totals.lent} color={colors.success} />
      </View>

      {summaries.length === 0 ? (
        <EmptyState
          icon="calculator-outline"
          title="No loans yet"
          message="Track what you owe (gold loan, EMIs, hand loans) and what others owe you."
        />
      ) : (
        <>
          <Section title="I owe" rows={owed} onPress={openDetail} empty="Nothing owed. Good." />
          <Section title="Owed to me" rows={lent} onPress={openDetail} empty="Nobody owes you anything." />
          {settled.length > 0 ? <Section title="Settled" rows={settled} onPress={openDetail} dim /> : null}
        </>
      )}

      <Button title="Add loan" icon="add" onPress={() => navigation.navigate('AddEditLoan')} style={styles.add} />
    </Screen>
  );
}

function TotalTile({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={[styles.tileValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
    </View>
  );
}

function Section({
  title,
  rows,
  onPress,
  empty,
  dim,
}: {
  title: string;
  rows: LoanSummary[];
  onPress: (id: string) => void;
  empty?: string;
  dim?: boolean;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {rows.length === 0 ? (
        <Text style={styles.empty}>{empty}</Text>
      ) : (
        rows.map((summary) => (
          <LoanRow key={summary.loan.id} summary={summary} dim={dim} onPress={() => onPress(summary.loan.id)} />
        ))
      )}
    </View>
  );
}

function LoanRow({ summary, dim, onPress }: { summary: LoanSummary; dim?: boolean; onPress: () => void }) {
  const { loan } = summary;
  const meta = LOAN_TYPE_META[loan.type];
  const detail = summary.nextDueDate
    ? `next ${formatDate(summary.nextDueDate)}${summary.monthsLeft ? ` · ${summary.monthsLeft} left` : ''}`
    : loan.closed || summary.remaining === 0
      ? 'settled'
      : loan.party;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, dim && styles.rowDim]}
      accessibilityRole="button"
      accessibilityLabel={`${loan.title}, ${formatCurrency(summary.remaining)} remaining`}
    >
      <IconTile icon={meta.icon} color={meta.color} size={44} iconSize={22} />
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {loan.title}
          {loan.party ? <Text style={styles.party}> · {loan.party}</Text> : null}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${summary.percentPaid}%`, backgroundColor: meta.color }]} />
        </View>
        <Text style={styles.meta} numberOfLines={1}>
          {summary.percentPaid}% paid · {detail}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{formatCurrency(summary.remaining)}</Text>
        <Text style={styles.of}>of {formatCurrency(loan.principal)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  tile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  tileLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tileValue: { fontSize: typography.heading, fontWeight: '700', marginTop: 2 },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  empty: { fontSize: typography.small, color: colors.textMuted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowDim: { opacity: 0.6 },
  body: { flex: 1 },
  title: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  party: { color: colors.textMuted, fontWeight: '400' },
  track: {
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.border,
    overflow: 'hidden',
    marginVertical: spacing.xs,
  },
  fill: { height: '100%', borderRadius: radius.full },
  meta: { fontSize: typography.small, color: colors.textMuted },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  of: { fontSize: 11, color: colors.textMuted },
  add: { marginTop: spacing.sm },
});
