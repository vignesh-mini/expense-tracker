import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectHomeLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { IconTile } from '@/components/IconTile';
import { Gradient } from '@/components/Gradient';
import { Screen } from '@/components/Screen';
import { SkeletonCard, SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import { selectAccountBalances, selectNetWorth } from '@/features/accounts/selectors';
import { selectAuthUser } from '@/features/auth/authSlice';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts } from '@/features/budgets/selectors';
import { AccountsCard } from '@/features/dashboard/components/AccountsCard';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import { selectMonthCashFlow, selectRecentTransactions, selectYearCashFlow } from '@/features/expenses/selectors';
import type { TransactionKind } from '@/features/expenses/types';
import { GoalProgressRow } from '@/features/goals/components/GoalProgressRow';
import { selectOpenGoalSummaries } from '@/features/goals/selectors';
import { selectLedgerScope } from '@/features/household/selectors';
import { selectDebtTotals, selectTotalNetWorth, selectUpcomingLoanDues } from '@/features/loans/selectors';
import { selectUnreadCount } from '@/features/notifications/notificationsSlice';
import { describeDue } from '@/features/recurring/schedule';
import { selectUpcomingDues } from '@/features/recurring/selectors';
import { PERIOD_WORD } from '@/features/recurring/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currentMonthKey, currentYearKey, formatCurrency, formatDate, formatMonth, todayISO } from '@/utils/format';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

function greeting(hour = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/**
 * The Home tab (lesson 16): the first screen after login, answering "how am
 * I doing?" in one scroll. It contains no new data logic at all: every number
 * comes from a selector that another screen already uses, and every card is
 * a component the dashboard already had. A new screen that is only
 * composition is the reward for keeping derivation in selectors.
 */
export function HomeScreen() {
  const navigation = useNavigation();
  const user = useAppSelector(selectAuthUser);
  const month = currentMonthKey();
  const year = currentYearKey();
  const flow = useAppSelector((state) => selectMonthCashFlow(state, month));
  const yearFlow = useAppSelector((state) => selectYearCashFlow(state, year));
  const accountRows = useAppSelector(selectAccountBalances);
  const netWorth = useAppSelector(selectNetWorth);
  const recent = useAppSelector(selectRecentTransactions);
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const unread = useAppSelector(selectUnreadCount);
  const today = todayISO();
  const upcoming = useAppSelector((state) => selectUpcomingDues(state, today, 7));
  const loanDues = useAppSelector((state) => selectUpcomingLoanDues(state, today, 7));
  const debts = useAppSelector((state) => selectDebtTotals(state, today));
  const totalNetWorth = useAppSelector((state) => selectTotalNetWorth(state, today));
  const goals = useAppSelector((state) => selectOpenGoalSummaries(state, today));
  const scope = useAppSelector(selectLedgerScope);

  // Rule dues and loan dues share one list; a loan with an EMI rule appears only as the rule.
  const upcomingAll = [
    ...upcoming.map((due) => ({
      key: `rule-${due.rule.id}`,
      title: due.rule.title,
      // A remind-only rule (lesson 21) is about this period, not a date: its row
      // keeps an Add button until the entry exists, then says so.
      hint: due.manual
        ? due.entered
          ? `entered ${PERIOD_WORD[due.rule.frequency]} ✓`
          : due.daysUntil < 0
            ? `${PERIOD_WORD[due.rule.frequency]} · not entered yet`
            : `${describeDue(due.daysUntil)} · enter it when you pay`
        : `${describeDue(due.daysUntil)} · ${formatDate(due.dueDate)}`,
      daysUntil: due.daysUntil,
      amount: due.rule.amount,
      income: due.rule.kind === 'income',
      entered: due.entered,
      addRuleId: due.manual && !due.entered ? due.rule.id : null,
    })),
    ...loanDues.map((due) => ({
      key: `loan-${due.summary.loan.id}`,
      title: `${due.summary.loan.direction === 'owed' ? 'EMI' : 'Repayment'}: ${due.summary.loan.title}`,
      hint: `${describeDue(due.daysUntil)} · ${formatDate(due.dueDate)}`,
      daysUntil: due.daysUntil,
      amount: due.summary.loan.emi ?? due.summary.remaining,
      income: due.summary.loan.direction === 'lent',
      entered: false,
      addRuleId: null,
    })),
  ].sort((a, b) => a.daysUntil - b.daysUntil);

  const firstName = (user?.displayName ?? '').trim().split(' ')[0] || 'there';

  const addTransaction = (kind: TransactionKind) => navigation.navigate('AddEditExpense', { kind });
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  // First load (lesson 26): the hero and cards in grey; the greeting is real because the user is.
  const loading = useAppSelector(selectHomeLoading);
  if (loading) {
    return (
      <Screen scroll edges={['top']}>
        <Text style={styles.greeting}>
          {greeting()}, {firstName}
        </Text>
        <Text style={[styles.subtitle, styles.skeletonSubtitle]}>{formatMonth(month)}</Text>
        <SkeletonHero />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  return (
    // No navigator header on this tab: the greeting row is the header. Only the top edge needs protecting.
    <Screen scroll edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting()}, {firstName}
          </Text>
          <Text style={styles.subtitle}>
            {formatMonth(month)}
            {scope && !scope.own ? ` · ${scope.label}` : ''}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          style={({ pressed }) => [styles.bell, pressed && styles.bellPressed]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        >
          <Ionicons name={unread > 0 ? 'notifications' : 'notifications-outline'} size={22} color={colors.text} />
          {unread > 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* ----- Total balance: net worth across accounts, with this month's flow underneath ----- */}
      <Gradient tone="hero" style={styles.hero}>
        {/* Two translucent circles give the hero depth (design refresh, lesson 26). */}
        <View style={[styles.blob, styles.blobLarge]} pointerEvents="none" />
        <View style={[styles.blob, styles.blobSmall]} pointerEvents="none" />
        <Text style={styles.heroLabel}>Total balance</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(totalNetWorth)}
        </Text>
        {accountRows.length === 0 ? (
          <Pressable onPress={() => navigation.navigate('Accounts')} hitSlop={6}>
            <Text style={styles.heroLink}>Add your accounts to track balances →</Text>
          </Pressable>
        ) : (
          <Text style={styles.heroMeta}>
            across {accountRows.length} {accountRows.length === 1 ? 'account' : 'accounts'}
          </Text>
        )}
        {debts.openCount > 0 ? (
          <Text style={styles.heroMeta}>
            accounts {formatCurrency(netWorth)} · owe {formatCurrency(debts.owed)} · owed to you{' '}
            {formatCurrency(debts.lent)}
          </Text>
        ) : null}
        <View style={styles.heroRow}>
          <HeroStat label="In this month" value={flow.income} />
          <HeroStat label="Spent" value={flow.spent} />
          <HeroStat label={flow.saved >= 0 ? 'Saved' : 'Over'} value={Math.abs(flow.saved)} />
        </View>
      </Gradient>

      <BudgetAlertBanner alerts={alerts} onPress={() => navigation.navigate('Budget')} />

      {/* ----- Quick actions ----- */}
      <View style={styles.actions}>
        {/* Colour-coded like the rows they create: red out, green in, blue across, amber paste. */}
        <QuickAction
          icon="remove-circle-outline"
          label="Expense"
          color={colors.danger}
          tint={colors.dangerSoft}
          onPress={() => addTransaction('expense')}
        />
        <QuickAction
          icon="add-circle-outline"
          label="Income"
          color={colors.success}
          tint={colors.successSoft}
          onPress={() => addTransaction('income')}
        />
        <QuickAction
          icon="swap-horizontal-outline"
          label="Transfer"
          color={colors.primaryLight}
          tint={colors.primarySoft}
          onPress={() => addTransaction('transfer')}
        />
        <QuickAction
          icon="document-text-outline"
          label="Import"
          color={colors.warning}
          tint={colors.warningSoft}
          onPress={() => navigation.navigate('ImportExpenses')}
        />
      </View>

      {/* ----- Lesson 21: savings and investments are money kept, so they live outside "spent" ----- */}
      <Card
        title="Savings & investments"
        tone="success"
        action={{ label: 'Dashboard', onPress: () => navigation.navigate('Tabs', { screen: 'Dashboard' }) }}
      >
        <SummaryRow
          label="Set aside this month"
          hint="savings + investments, not counted as spending"
          value={flow.setAside}
        />
        <SummaryRow label="Set aside this year" value={yearFlow.setAside} />
        <SummaryRow
          label={flow.left >= 0 ? 'Left after setting aside' : 'Short this month'}
          hint={flow.savingsRate !== null ? `kept ${flow.savingsRate}% of income` : 'no income recorded yet'}
          value={Math.abs(flow.left)}
          color={flow.left >= 0 ? colors.success : colors.danger}
        />
      </Card>

      <Card
        title="Goals"
        tone="primary"
        action={{ label: goals.length > 0 ? 'Manage' : 'Add', onPress: () => navigation.navigate('Goals') }}
      >
        {goals.length === 0 ? (
          <Text style={styles.hint}>
            Give savings a purpose: an emergency fund, a trip, a bike. Tag entries and watch the bar.
          </Text>
        ) : (
          goals
            .slice(0, 3)
            .map((summary) => (
              <GoalProgressRow
                key={summary.goal.id}
                summary={summary}
                onPress={() => navigation.navigate('AddEditGoal', { goalId: summary.goal.id })}
              />
            ))
        )}
      </Card>

      <Card
        title="Loans & debts"
        tone="warning"
        action={{ label: debts.openCount > 0 ? 'Manage' : 'Add', onPress: () => navigation.navigate('Loans') }}
      >
        {debts.openCount === 0 ? (
          <Text style={styles.hint}>Track EMIs, gold loans and hand loans, and money friends owe you.</Text>
        ) : (
          <>
            <SummaryRow label="You owe" value={debts.owed} color={colors.danger} />
            <SummaryRow label="Owed to you" value={debts.lent} color={colors.success} />
            <SummaryRow label="Open loans" hint="see each one for its finish line" value={debts.openCount} plain />
          </>
        )}
      </Card>

      <AccountsCard rows={accountRows} netWorth={netWorth} onManage={() => navigation.navigate('Accounts')} />

      <Card title="Upcoming" action={{ label: 'Manage', onPress: () => navigation.navigate('Recurring') }}>
        {upcomingAll.length === 0 ? (
          <Text style={styles.hint}>Nothing due in the next 7 days. Add rent, salary or EMIs as recurring rules.</Text>
        ) : (
          upcomingAll.map(({ key, title, hint, amount, income, entered, addRuleId }) => (
            <View key={key} style={styles.upcomingRow}>
              <View style={styles.summaryText}>
                <Text style={styles.summaryLabel}>{title}</Text>
                <Text style={styles.summaryHint}>{hint}</Text>
              </View>
              <Text style={[styles.summaryValue, income && { color: colors.success }, entered && styles.summaryMuted]}>
                {income ? '+' : ''}
                {formatCurrency(amount)}
              </Text>
              {addRuleId ? (
                <Pressable
                  onPress={() => navigation.navigate('AddEditExpense', { ruleId: addRuleId })}
                  style={styles.addPill}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${title}`}
                >
                  <Text style={styles.addPillText}>Add</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </Card>

      <Card
        title="Recent"
        action={{ label: 'See all', onPress: () => navigation.navigate('Tabs', { screen: 'Expenses' }) }}
      >
        {recent.length === 0 ? (
          <Text style={styles.hint}>Nothing yet. Use the buttons above to add your first expense or income.</Text>
        ) : (
          <View style={styles.recent}>
            {recent.map((item) => (
              <ExpenseItem key={item.id} expense={item} onPress={openExpense} />
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.heroStat}>
      <Text style={styles.heroStatLabel}>{label}</Text>
      <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
        {formatCurrency(value)}
      </Text>
    </View>
  );
}

function QuickAction({
  icon,
  label,
  color,
  tint,
  onPress,
}: {
  icon: IoniconName;
  label: string;
  color: string;
  tint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <IconTile icon={icon} color={color} tint={tint} size={54} iconSize={26} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function SummaryRow({
  label,
  hint,
  value,
  color,
  plain,
}: {
  label: string;
  hint?: string;
  value: number;
  color?: string;
  /** show the number as-is (a count), not as currency */
  plain?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <View style={styles.summaryText}>
        <Text style={styles.summaryLabel}>{label}</Text>
        {hint ? <Text style={styles.summaryHint}>{hint}</Text> : null}
      </View>
      <Text style={[styles.summaryValue, color ? { color } : null]}>
        {plain ? String(value) : formatCurrency(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
  headerText: { flex: 1 },
  greeting: { fontSize: typography.heading, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  skeletonSubtitle: { marginBottom: spacing.md },
  bell: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.raised,
  },
  bellPressed: { opacity: 0.8 },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  badgeText: { color: colors.white, fontSize: 11, fontWeight: '700' },
  hero: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadow.glow,
  },
  blob: { position: 'absolute', borderRadius: radius.full, backgroundColor: colors.whiteFaint },
  blobLarge: { width: 220, height: 220, top: -90, right: -60 },
  blobSmall: { width: 120, height: 120, bottom: -50, right: 60, backgroundColor: colors.whiteSoft },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: typography.small, textTransform: 'uppercase', letterSpacing: 1 },
  heroValue: {
    color: colors.white,
    fontSize: typography.display,
    fontWeight: '800',
    marginTop: spacing.xs,
    letterSpacing: -0.5,
  },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: 2 },
  heroLink: {
    color: colors.white,
    fontSize: typography.small,
    fontWeight: '600',
    marginTop: 2,
    textDecorationLine: 'underline',
  },
  heroRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF33',
  },
  heroStat: { flex: 1 },
  heroStatLabel: { color: colors.onPrimaryMuted, fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  heroStatValue: { color: colors.white, fontSize: typography.body, fontWeight: '700', marginTop: 2 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  action: { alignItems: 'center', gap: spacing.xs, width: 72 },
  actionPressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  actionLabel: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  summaryText: { flex: 1 },
  summaryLabel: { fontSize: typography.body, color: colors.text, fontWeight: '500' },
  summaryHint: { fontSize: 11, color: colors.textMuted, marginTop: 1 },
  summaryValue: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  summaryMuted: { color: colors.textMuted },
  addPill: {
    paddingVertical: spacing.xs + 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  addPillText: { color: colors.white, fontSize: typography.small, fontWeight: '700' },
  hint: { fontSize: typography.small, color: colors.textMuted },
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  recent: { gap: spacing.sm },
});
