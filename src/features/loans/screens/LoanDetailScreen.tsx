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
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'LoanDetail'>;

/**
 * One loan: the balance as a progress hero, the terms, the actions (record a
 * payment, set up or edit the EMI rule, edit the loan) and every payment so
 * far. Nothing is fetched; it is all selectors over data the app already holds.
 */
export function LoanDetailScreen({ route, navigation }: Props) {
  const t = useT();
  const { loanId } = route.params;
  const loan = useAppSelector((state) => selectLoanById(state, loanId));
  const payments = useAppSelector((state) => selectLoanPayments(state, loanId));
  const rule = useAppSelector((state) => selectRuleForLoan(state, loanId));
  const accountNames = useAppSelector(selectAccountNameMap);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: loan?.title ?? t.nav.loan,
      headerRight: () =>
        loan ? (
          <Pressable
            onPress={() => navigation.navigate('AddEditLoan', { loanId })}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.headerAction}>{t.common.edit}</Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, loan, loanId, t]);

  const openPayment = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  // Deleted from the edit screen while this one was still mounted underneath.
  if (!loan) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="calculator-outline" title={t.loans.notFound} message={t.loans.notFoundMessage} />
      </Screen>
    );
  }

  const summary = summarizeLoan(loan, payments, todayISO());
  const owed = loan.direction === 'owed';

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>
          {t.loans.direction[loan.direction]} · {t.loans.types[loan.type]}
          {loan.party ? ` · ${loan.party}` : ''}
        </Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(summary.remaining)}
        </Text>
        <Text style={styles.heroMeta}>
          {summary.interest > 0
            ? t.loans.heroWithInterest(formatCurrency(loan.principal), formatCurrency(summary.interest))
            : t.loans.heroRemaining(formatCurrency(loan.principal))}{' '}
          · {t.loans.percentPaid(summary.percentPaid)}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${summary.percentPaid}%` }]} />
        </View>
      </PrimaryGradient>

      <View style={styles.actions}>
        <Button
          title={owed ? t.loans.recordPayment : t.loans.recordRepayment}
          icon="add"
          onPress={() => navigation.navigate('AddEditExpense', { loanId })}
          disabled={loan.closed}
        />
        <Button
          title={rule ? t.loans.editRule : t.loans.setUpRule}
          variant="secondary"
          icon="repeat-outline"
          onPress={() =>
            rule
              ? navigation.navigate('AddEditRecurring', { ruleId: rule.id })
              : navigation.navigate('AddEditRecurring', { loanId })
          }
        />
      </View>

      <Card title={t.loans.terms}>
        <Row
          label={t.loans.interest}
          value={loan.interestRate > 0 ? t.loans.perYear(loan.interestRate) : t.loans.interestFree}
        />
        {loan.interestRate > 0 ? <Text style={styles.interestNote}>{t.loans.interestNote}</Text> : null}
        {summary.emiTooLow ? (
          <Text style={[styles.interestNote, styles.interestWarning]}>{t.loans.emiTooLow}</Text>
        ) : null}
        <Row
          label={owed ? t.loans.emi : t.loans.instalment}
          value={loan.emi ? formatCurrency(loan.emi) : t.loans.notFixed}
        />
        <Row
          label={t.loans.nextDueLabel}
          value={
            summary.nextDueDate
              ? formatDate(summary.nextDueDate)
              : loan.dueDay
                ? t.loans.settledValue
                : t.loans.noFixedDay
          }
        />
        <Row label={t.loans.started} value={formatDate(loan.startDate)} />
        <Row label={t.loans.tenure} value={loan.tenureMonths ? t.loans.months(loan.tenureMonths) : t.loans.openEnded} />
        <Row
          label={t.loans.endBy[loan.direction]}
          value={summary.projectedEnd ? formatMonth(summary.projectedEnd) : t.loans.needsEmi}
          highlight
        />
        <Row label={t.loans.account[loan.direction]} value={getAccountName(accountNames, loan.accountId)} />
        {rule ? <Row label={t.loans.rule} value={rule.paused ? t.rules.paused : t.loans.active} /> : null}
        {loan.note ? <Row label={t.loans.note} value={loan.note} /> : null}
      </Card>

      <Card title={t.loans.payments(summary.paymentCount)}>
        {payments.length === 0 ? (
          <Text style={styles.hint}>{t.loans.noPayments}</Text>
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
