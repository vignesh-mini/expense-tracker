import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectLoansLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, type, type TintName } from '@/theme';
import { formatCurrency, formatDate, todayISO } from '@/utils/format';
import type { LoanSummary } from '../math';
import { selectDebtTotals, selectLoanSummaries } from '../selectors';
import { LOAN_TYPE_META } from '../types';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Loans'>;

/** Two cards, "I owe" and "Owed to me", each with its total; settled loans in a third at the bottom. */
export function LoansScreen({ navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const summaries = useAppSelector((state) => selectLoanSummaries(state, today));
  const totals = useAppSelector((state) => selectDebtTotals(state, today));
  const loading = useAppSelector(selectLoansLoading);

  const open = summaries.filter((s) => !s.loan.closed && s.remaining > 0);
  const owed = open.filter((s) => s.loan.direction === 'owed');
  const lent = open.filter((s) => s.loan.direction === 'lent');
  const settled = summaries.filter((s) => s.loan.closed || s.remaining === 0);

  const openDetail = (id: string) => navigation.navigate('LoanDetail', { loanId: id });
  const add = () => navigation.navigate('AddEditLoan');

  // One Add recipe (release audit M14): Add in the header, an inline button only when the list is empty.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title={t.common.add}
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel={t.loans.addLoan}
          onPress={() => navigation.navigate('AddEditLoan')}
        />
      ),
    });
  }, [navigation, t]);

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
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
        {/* Home's tile recipe (spec 8.3): peach for money going out, mint for money coming in. */}
        <TotalTile label={t.loans.direction.owed} value={totals.owed} tint="peach" />
        <TotalTile label={t.loans.direction.lent} value={totals.lent} tint="mint" />
      </View>

      {summaries.length === 0 ? (
        <>
          <EmptyState icon="calculator-outline" title={t.loans.emptyTitle} message={t.loans.emptyMessage} />
          <Button
            title={t.loans.addLoan}
            icon="add"
            iconPosition="left"
            size="sm"
            onPress={add}
            style={styles.emptyAdd}
          />
        </>
      ) : (
        <>
          <Section title={t.loans.direction.owed} rows={owed} onPress={openDetail} empty={t.loans.nothingOwed} />
          <Section title={t.loans.direction.lent} rows={lent} onPress={openDetail} empty={t.loans.nobodyOwes} />
          {settled.length > 0 ? <Section title={t.loans.settled} rows={settled} onPress={openDetail} dim /> : null}
        </>
      )}
    </Screen>
  );
}

function TotalTile({ label, value, tint }: { label: string; value: number; tint: TintName }) {
  return (
    <View style={[styles.tile, { backgroundColor: tints[tint].fill }]}>
      <Text style={[styles.tileLabel, { color: tints[tint].text }]}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
    </View>
  );
}

/** One white card per group (audit M15), its rows divided by hairlines; a one-line note when the group is empty. */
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
    <Card title={title}>
      {rows.length === 0 ? (
        <Text style={styles.empty}>{empty}</Text>
      ) : (
        rows.map((summary, index) => (
          <LoanRow
            key={summary.loan.id}
            summary={summary}
            first={index === 0}
            dim={dim}
            onPress={() => onPress(summary.loan.id)}
          />
        ))
      )}
    </Card>
  );
}

function LoanRow({
  summary,
  first,
  dim,
  onPress,
}: {
  summary: LoanSummary;
  first: boolean;
  dim?: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const { loan } = summary;
  const meta = LOAN_TYPE_META[loan.type];
  const settled = loan.closed || summary.remaining === 0;
  // The caption is built from parts so a loan with no party or no due date simply says less.
  const caption = [
    loan.party,
    t.loans.percentPaid(summary.percentPaid),
    summary.nextDueDate
      ? t.loans.nextDue(formatDate(summary.nextDueDate), summary.monthsLeft)
      : settled
        ? t.loans.settledCaption
        : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <ListRow
      icon={meta.icon}
      color={meta.color}
      title={loan.title}
      caption={caption}
      progress={{ percent: summary.percentPaid, color: meta.color }}
      value={formatCurrency(summary.remaining)}
      valueNote={t.loans.ofAmount(formatCurrency(loan.principal))}
      first={first}
      dim={dim}
      onPress={onPress}
      accessibilityLabel={t.loans.remainingLabel(loan.title, formatCurrency(summary.remaining))}
    />
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg },
  tile: { flex: 1, minHeight: 64, borderRadius: radius.tile, paddingVertical: 11, paddingHorizontal: 14 },
  tileLabel: { ...type.label },
  tileValue: { ...type.stat, color: colors.text, marginTop: 2 },
  empty: { ...type.caption, color: colors.textMuted },
  emptyAdd: { alignSelf: 'center' },
});
