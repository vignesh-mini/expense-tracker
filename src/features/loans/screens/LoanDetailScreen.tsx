import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { getAccountName, selectAccountNameMap } from '@/features/accounts/selectors';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography, type } from '@/theme';
import { formatCurrency, formatDate, formatMonth, todayISO } from '@/utils/format';
import { summarizeLoan } from '../math';
import { selectLoanById, selectLoanPayments, selectRuleForLoan } from '../selectors';
import { DIRECTION_LABEL, LOAN_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'LoanDetail'>;

/**
 * One loan: the balance as a progress hero, the terms, the actions (record a
 * payment, set up or edit the EMI rule, edit the loan) and every payment so
 * far. Nothing is fetched; it is all selectors over data the app already holds.
 */
export function LoanDetailScreen({ route, navigation }: Props) {
  const { loanId } = route.params;
  const loan = useAppSelector((state) => selectLoanById(state, loanId));
  const payments = useAppSelector((state) => selectLoanPayments(state, loanId));
  const rule = useAppSelector((state) => selectRuleForLoan(state, loanId));
  const accountNames = useAppSelector(selectAccountNameMap);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: loan?.title ?? 'Loan',
      headerRight: () =>
        loan ? (
          <Pressable
            onPress={() => navigation.navigate('AddEditLoan', { loanId })}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.headerAction}>Edit</Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, loan, loanId]);

  const openPayment = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  // Deleted from the edit screen while this one was still mounted underneath.
  if (!loan) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="calculator-outline" title="Loan not found" message="It may have been deleted." />
      </Screen>
    );
  }

  const summary = summarizeLoan(loan, payments, todayISO());
  const meta = LOAN_TYPE_META[loan.type];
  const owed = loan.direction === 'owed';

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>
          {DIRECTION_LABEL[loan.direction]} · {meta.label}
          {loan.party ? ` · ${loan.party}` : ''}
        </Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(summary.remaining)}
        </Text>
        <Text style={styles.heroMeta}>
          {summary.interest > 0
            ? `of ${formatCurrency(loan.principal)} + ${formatCurrency(summary.interest)} interest so far`
            : `remaining of ${formatCurrency(loan.principal)}`}{' '}
          · {summary.percentPaid}% paid
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${summary.percentPaid}%` }]} />
        </View>
      </PrimaryGradient>

      <View style={styles.actions}>
        <Button
          title={owed ? 'Record payment' : 'Record repayment'}
          icon="add"
          onPress={() => navigation.navigate('AddEditExpense', { loanId })}
          disabled={loan.closed}
        />
        <Button
          title={rule ? 'Edit EMI rule' : 'Set up EMI rule'}
          variant="secondary"
          icon="repeat-outline"
          onPress={() =>
            rule
              ? navigation.navigate('AddEditRecurring', { ruleId: rule.id })
              : navigation.navigate('AddEditRecurring', { loanId })
          }
        />
      </View>

      <Card title="Terms">
        <Row label="Interest" value={loan.interestRate > 0 ? `${loan.interestRate}% per year` : 'Interest-free'} />
        {loan.interestRate > 0 ? (
          <Text style={styles.interestNote}>
            The balance includes interest, estimated day by day on what is still owed. The statement from your lender is
            the exact figure.
          </Text>
        ) : null}
        {summary.emiTooLow ? (
          <Text style={[styles.interestNote, styles.interestWarning]}>
            This instalment is smaller than one month of interest, so the balance keeps growing. Raise the instalment to
            see an end date.
          </Text>
        ) : null}
        <Row label={owed ? 'EMI' : 'Instalment'} value={loan.emi ? formatCurrency(loan.emi) : 'Not fixed'} />
        <Row
          label="Next due"
          value={summary.nextDueDate ? formatDate(summary.nextDueDate) : loan.dueDay ? 'Settled' : 'No fixed day'}
        />
        <Row label="Started" value={formatDate(loan.startDate)} />
        <Row label="Tenure" value={loan.tenureMonths ? `${loan.tenureMonths} months` : 'Open-ended'} />
        <Row
          label={owed ? 'Debt-free by' : 'Fully repaid by'}
          value={summary.projectedEnd ? formatMonth(summary.projectedEnd) : 'Needs an EMI to estimate'}
          highlight
        />
        <Row label={owed ? 'Pay from' : 'Repaid into'} value={getAccountName(accountNames, loan.accountId)} />
        {rule ? <Row label="Recurring rule" value={rule.paused ? 'Paused' : 'Active'} /> : null}
        {loan.note ? <Row label="Note" value={loan.note} /> : null}
      </Card>

      <Card title={`Payments (${summary.paymentCount})`}>
        {payments.length === 0 ? (
          <Text style={styles.hint}>
            No payments yet. Each one is a normal transaction tagged with this loan, so it also shows in your spending
            and account balances.
          </Text>
        ) : (
          <View style={styles.list}>
            {payments.map((item) => (
              <ExpenseItem key={item.id} expense={item} onPress={openPayment} />
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}

function Row({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, highlight && styles.rowHighlight]} numberOfLines={2}>
        {value}
      </Text>
      {highlight ? <Ionicons name="flag-outline" size={14} color={colors.primaryLight} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  interestNote: { ...type.caption, color: colors.textMuted, marginTop: 2, marginBottom: spacing.xs },
  interestWarning: { color: colors.danger, fontWeight: '700' },
  headerAction: { color: colors.primaryLight, fontWeight: '600', fontSize: typography.body },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.white },
  actions: { gap: spacing.sm, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  rowLabel: { flex: 1, fontSize: typography.small, color: colors.textMuted },
  rowValue: { fontSize: typography.body, color: colors.text, fontWeight: '500', textAlign: 'right', flexShrink: 1 },
  rowHighlight: { color: colors.primaryLight, fontWeight: '700' },
  hint: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18 },
  list: { gap: spacing.sm },
});
