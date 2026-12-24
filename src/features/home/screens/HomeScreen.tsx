import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectBudgetLoading, selectHomeScreenLoading } from '@/app/loadingSelectors';
import { Card } from '@/components/Card';
import { ProgressRing } from '@/components/charts/ProgressRing';
import { IconTile } from '@/components/IconTile';
import { ProfileAvatar } from '@/features/profile/components/ProfileAvatar';
import { Screen } from '@/components/Screen';
import { SkeletonCard, SkeletonHero } from '@/components/Skeleton';
import { selectAccountBalances, selectCardBillsDueSoon } from '@/features/accounts/selectors';
import { offeredReviewMonth } from '@/features/review/monthReview';
import { offeredReviewYear } from '@/features/review/yearReview';
import { QuickAddBar } from '@/features/expenses/components/QuickAddBar';
import { selectAuthUser } from '@/features/auth/authSlice';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts, selectHasBudget } from '@/features/budgets/selectors';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import { selectExpenseItems } from '@/features/expenses/expensesSlice';
import { sameSpanLastMonth } from '@/features/expenses/period';
import {
  selectAllTransactions,
  selectMonthCashFlow,
  selectPeriodCashFlow,
  selectRecentTransactions,
  selectTransactionsForMonth,
} from '@/features/expenses/selectors';
import type { TransactionKind } from '@/features/expenses/types';
import { describePace } from '@/features/goals/describe';
import type { GoalSummary } from '@/features/goals/math';
import { selectOpenGoalSummaries } from '@/features/goals/selectors';
import { selectLedgerScope } from '@/features/household/selectors';
import { selectDebtTotals, selectTotalNetWorth, selectUpcomingLoanDues } from '@/features/loans/selectors';
import { selectUnreadCount } from '@/features/notifications/notificationsSlice';
import { describeDue } from '@/features/recurring/schedule';
import { selectRepeatSuggestions, selectUpcomingDues } from '@/features/recurring/selectors';
import { colors, layout, radius, shadow, spacing, tints, type, type TintName } from '@/theme';
import {
  currentMonthKey,
  formatCurrency,
  formatCurrencyShort,
  formatDate,
  formatMonth,
  formatMonthShort,
  formatSignedCurrency,
  capitalizeWords,
  todayISO,
} from '@/utils/format';
import { summarizeBalances } from '../balanceSummary';
import { GettingStartedCard } from '../components/GettingStartedCard';
import { SafeToSpendCard } from '../components/SafeToSpendCard';
import { selectSmsInbox } from '@/features/sms/smsInboxSlice';
import { billState } from '@/features/accounts/components/billState';
import { selectSafeToSpend } from '../selectors';
import { gettingStartedSteps, isGettingStarted, type GettingStartedKey } from '../gettingStarted';
import { MASK, useHideAmounts } from '../useHideAmounts';
import { useT, type Strings } from '@/i18n';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** Spec 9.1: the latest three transactions; "See all" opens the rest. */
const RECENT_COUNT = 3;

function greeting(t: Strings, hour = new Date().getHours()): string {
  if (hour < 12) return t.home.morning;
  if (hour < 17) return t.home.afternoon;
  return t.home.evening;
}

/**
 * The Home tab (lesson 16), rebuilt to the Fresh Light spec (lesson 27, 9.1):
 *
 *   header        avatar, greeting, bell
 *   balance card  net of all accounts, "In accounts · Card dues" under it, an eye to hide amounts
 *   4 tiles       Income / Spent (vs the same days last month) / Saved or Over / Set aside
 *   quick actions Expense, Income, Transfer, Import
 *   goal card     the first active goal, as a ring
 *   Recent        the latest three transactions
 *
 * It still contains no data logic: every number comes from a selector another
 * screen already uses (the cash flow, balances, goal summaries). A redesign
 * that only touches layout and styles is the reward for keeping derivation in
 * selectors. Two extras appear only when they have something to say: budget
 * alerts (under the tiles) and upcoming dues (under Recent; a remind-only rule
 * keeps its Add button there, lesson 21).
 */
export function HomeScreen() {
  const navigation = useNavigation();
  const user = useAppSelector(selectAuthUser);
  const t = useT();
  const month = currentMonthKey();
  const flow = useAppSelector((state) => selectMonthCashFlow(state, month));
  const accountRows = useAppSelector(selectAccountBalances);
  // Held vs owed vs net, and how many accounts look broken (balanceSummary.ts, pure and tested).
  const balance = summarizeBalances(accountRows);
  const { hidden, toggle: toggleHidden } = useHideAmounts();
  const recent = useAppSelector(selectRecentTransactions).slice(0, RECENT_COUNT);
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const unread = useAppSelector(selectUnreadCount);
  const today = todayISO();
  // Spent so far vs the SAME days of last month (1–22 Nov on 22 Dec). useMemo keeps the Period
  // object stable for the memoized selector; it only changes when the date does.
  const lastSpan = useMemo(() => sameSpanLastMonth(today), [today]);
  const lastSpent = useAppSelector((state) => selectPeriodCashFlow(state, lastSpan).spent);
  const upcoming = useAppSelector((state) => selectUpcomingDues(state, today, 7));
  const loanDues = useAppSelector((state) => selectUpcomingLoanDues(state, today, 7));
  const debts = useAppSelector((state) => selectDebtTotals(state, today));
  const totalNetWorth = useAppSelector((state) => selectTotalNetWorth(state, today));
  const goals = useAppSelector((state) => selectOpenGoalSummaries(state, today));
  const scope = useAppSelector(selectLedgerScope);

  // The first-run checklist (release audit): derived, never stored. Each step is "done"
  // when the data it creates exists, so the card ticks itself and goes away on its own.
  const transactionCount = useAppSelector((state) => selectExpenseItems(state).length);
  const hasBudget = useAppSelector(selectHasBudget);
  // The Home skeleton does not wait for the budget slice; the card does, or "Set a
  // monthly budget" would show unticked for a moment on a ledger that has one.
  const budgetLoading = useAppSelector(selectBudgetLoading);
  const steps = gettingStartedSteps({ accounts: accountRows.length, transactions: transactionCount, hasBudget });
  const showGettingStarted = !budgetLoading && isGettingStarted(steps);
  // Lesson 37: today's share of what is left this month (pure maths in safeToSpend.ts). It waits
  // for the budget too: before the budget arrives it would show the income basis, then jump.
  const safe = useAppSelector((state) => selectSafeToSpend(state, today));
  // Lesson 40, phase B: bank SMS waiting on this phone (0 when the feature is off or absent).
  const smsWaiting = useAppSelector(selectSmsInbox).length;
  // Lesson 41: card statements due within a few days (or overdue), the soonest first.
  const cardBills = useAppSelector((state) => selectCardBillsDueSoon(state, today));
  // Lesson 42: on the first days of a month, last month's review, if that month has any entries.
  // Lesson 43: payments that look like subscriptions without a rule.
  const repeats = useAppSelector((state) => selectRepeatSuggestions(state, today)).length;
  // Lesson 53: in the first half of January, last year's review (if that year has entries).
  const reviewYear = offeredReviewYear(today);
  const yearReady = useAppSelector((state) =>
    reviewYear ? selectAllTransactions(state).some((item) => item.date.startsWith(reviewYear)) : false,
  );
  const reviewMonth = offeredReviewMonth(today);
  const reviewReady = useAppSelector((state) =>
    reviewMonth ? selectTransactionsForMonth(state, reviewMonth).length > 0 : false,
  );

  // Rule dues and loan dues share one list; a loan with an EMI rule appears only as the rule.
  const upcomingAll = [
    ...upcoming.map((due) => ({
      key: `rule-${due.rule.id}`,
      title: due.rule.title,
      // A remind-only rule (lesson 21) is about this period, not a date: its row
      // keeps an Add button until the entry exists, then says so.
      hint: due.manual
        ? due.entered
          ? t.recurring.entered(t.recurring.period[due.rule.frequency])
          : due.daysUntil < 0
            ? t.recurring.notEntered(t.recurring.period[due.rule.frequency])
            : t.recurring.enterWhenPaid(describeDue(due.daysUntil))
        : `${describeDue(due.daysUntil)} · ${formatDate(due.dueDate)}`,
      daysUntil: due.daysUntil,
      amount: due.rule.amount,
      income: due.rule.kind === 'income',
      entered: due.entered,
      addRuleId: due.manual && !due.entered ? due.rule.id : null,
      // Same chip recipe as Recent: a repeat glyph, mint for money in, sand for money out.
      icon: 'repeat-outline' as IoniconName,
      tint: (due.rule.kind === 'income' ? 'mint' : 'sand') as TintName,
    })),
    ...loanDues.map((due) => ({
      key: `loan-${due.summary.loan.id}`,
      title: `${due.summary.loan.direction === 'owed' ? t.recurring.emi : t.recurring.repayment}: ${due.summary.loan.title}`,
      hint: `${describeDue(due.daysUntil)} · ${formatDate(due.dueDate)}`,
      daysUntil: due.daysUntil,
      amount: due.summary.loan.emi ?? due.summary.remaining,
      income: due.summary.loan.direction === 'lent',
      entered: false,
      addRuleId: null,
      icon: 'calculator-outline' as IoniconName,
      tint: (due.summary.loan.direction === 'lent' ? 'mint' : 'peach') as TintName,
    })),
  ].sort((a, b) => a.daysUntil - b.daysUntil);

  // Shown capitalised ("vignesh" -> "Vignesh"); the stored name is left exactly as typed.
  const firstName = capitalizeWords((user?.displayName ?? '').trim().split(' ')[0]) || 'there';
  const initial = (firstName === 'there' ? (user?.email ?? '?') : firstName).charAt(0).toUpperCase();
  const greetingLine = scope && !scope.own ? `${greeting(t)} · ${scope.label}` : greeting(t);

  // The month tiles are doors: each opens the screen that breaks its number down.
  const openExpenses = () => navigation.navigate('Tabs', { screen: 'Expenses' });
  const openInsights = () => navigation.navigate('Tabs', { screen: 'Dashboard' });
  const addTransaction = (kind: TransactionKind) => navigation.navigate('AddEditExpense', { kind });
  // Each checklist row opens the form that completes it, not the list behind it.
  const openStep = (key: GettingStartedKey) => {
    if (key === 'account') navigation.navigate('AddEditAccount');
    else if (key === 'expense') navigation.navigate('AddEditExpense', { kind: 'expense' });
    else navigation.navigate('Budget');
  };
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  const header = (
    <View style={styles.header}>
      {/* Avatar + greeting are one tap target: they open Profile (lesson 27). */}
      <Pressable
        onPress={() => navigation.navigate('Profile')}
        style={({ pressed }) => [styles.who, pressed && styles.whoPressed]}
        accessibilityRole="button"
        accessibilityLabel={`${firstName}. Open profile`}
      >
        <ProfileAvatar initial={initial} />
        <View style={styles.headerText}>
          <Text style={styles.greeting} numberOfLines={1}>
            {greetingLine}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {firstName}
          </Text>
        </View>
      </Pressable>
      <Pressable
        onPress={() => navigation.navigate('Notifications')}
        style={({ pressed }) => [styles.bell, pressed && styles.bellPressed]}
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? `${t.home.notifications}, ${unread}` : t.home.notifications}
      >
        <Ionicons name="notifications-outline" size={20} color={colors.text} />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );

  // First load (lesson 26): the balance card and tiles in grey; the header is real because the user is.
  const loading = useAppSelector(selectHomeScreenLoading);
  if (loading) {
    return (
      <Screen scroll edges={['top']}>
        <View style={styles.top}>{header}</View>
        <SkeletonHero />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={3} />
      </Screen>
    );
  }

  const kept = flow.savingsRate;
  const money = (amount: number) => (hidden ? MASK : formatCurrency(amount));
  const short = (amount: number) => (hidden ? MASK : formatCurrencyShort(amount));
  // "↑ 12% vs 1–22 Nov"; nothing when last month had no spending to compare with.
  const spentChange = lastSpent > 0 ? Math.round(((flow.spent - lastSpent) / lastSpent) * 100) : null;
  const spanLabel = `1–${Number(lastSpan.end.slice(8, 10))} ${formatMonthShort(lastSpan.start.slice(0, 7))}`;
  const spentNote =
    spentChange === null
      ? undefined
      : spentChange === 0
        ? t.home.sameAs(spanLabel)
        : t.home.versus(spentChange > 0 ? '↑' : '↓', Math.abs(spentChange), spanLabel);
  // With no income recorded, "Over ₹19,268" accused the user of overspending when the salary was
  // simply not entered yet; the tile asks for the income instead.
  const noIncome = flow.income === 0;

  return (
    // No navigator header on this tab: the greeting row is the header. Only the top edge needs protecting.
    <Screen scroll edges={['top']}>
      <View style={styles.top}>{header}</View>

      {/* ----- 8.2 Balance card: the largest, highest-contrast element on the screen -----
          It is also a DOOR (release audit M21): the whole card opens Accounts, the way every
          tile below opens its breakdown. The chip inside stays its own Pressable; the inner
          one wins a tap, so "Add your accounts" and the card never fight. */}
      <Pressable
        onPress={() => navigation.navigate('Accounts')}
        style={({ pressed }) => [styles.hero, pressed && styles.heroPressed]}
        accessibilityRole="button"
        accessibilityLabel={t.settings.rows.accounts[0]}
        accessibilityHint={`${balance.hasCards ? t.home.netBalance : t.home.totalBalance} ${hidden ? '' : formatCurrency(balance.net)}`}
      >
        {/* Two concentric rings, decoration only: hidden from screen readers. */}
        <View
          style={styles.rings}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.ringOuter} />
          <View style={styles.ringInner} />
        </View>
        <View style={styles.heroTop}>
          {/* "Net" once a card exists: the number is held money MINUS card dues, not cash in hand. */}
          <Text style={styles.heroLabel}>
            {balance.hasCards ? t.home.netBalance : t.home.totalBalance}
            {accountRows.length > 0 ? ` · ${t.common.accounts(accountRows.length)}` : ''}
          </Text>
          {/* The eye: hide every amount on this card and the tiles (device-local, useHideAmounts). */}
          <Pressable
            onPress={toggleHidden}
            hitSlop={10}
            style={styles.eye}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t.home.showAmounts : t.home.hideAmounts}
          >
            <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.onPrimaryMuted} />
          </Pressable>
        </View>
        {/* Spec 5.2: shrink a long amount to fit one line instead of wrapping. */}
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {money(balance.net)}
        </Text>
        {balance.hasCards ? (
          <Text style={styles.heroMeta} numberOfLines={1}>
            {t.home.inAccounts} {short(balance.inAccounts)} · {t.home.cardDues} {short(balance.cardDues)}
          </Text>
        ) : null}
        {debts.openCount > 0 ? (
          // A link, not a line (audit M21): Loans used to be reachable only from Settings or a due row.
          <Pressable
            onPress={() => navigation.navigate('Loans')}
            hitSlop={8}
            style={styles.heroLink}
            accessibilityRole="link"
            accessibilityLabel={`${t.home.netWorthAfterLoans} ${hidden ? '' : formatCurrency(totalNetWorth)}`}
          >
            <Text style={styles.heroMeta}>
              {t.home.netWorthAfterLoans} {money(totalNetWorth)}
            </Text>
            <Ionicons name="chevron-forward" size={12} color={colors.onPrimaryMuted} />
          </Pressable>
        ) : null}
        {accountRows.length === 0 ? (
          <Pressable onPress={() => navigation.navigate('Accounts')} style={styles.heroChip} accessibilityRole="button">
            <Ionicons name="add" size={14} color={colors.white} />
            <Text style={styles.heroChipText}>{t.home.addYourAccounts}</Text>
          </Pressable>
        ) : balance.belowZero > 0 ? (
          // A cash or bank account below zero is almost always a missing opening balance; say so,
          // and open Set balances, where it is fixed. Derived from data, so it goes once the balances are real.
          <Pressable
            onPress={() => navigation.navigate('SetBalances')}
            style={styles.heroChip}
            accessibilityRole="button"
          >
            <Ionicons name="alert-circle-outline" size={14} color={colors.white} />
            <Text style={styles.heroChipText}>{t.home.belowZero(balance.belowZero)}</Text>
          </Pressable>
        ) : kept !== null ? (
          <View style={styles.heroChip}>
            <Ionicons name={kept >= 0 ? 'chevron-up' : 'chevron-down'} size={14} color={colors.white} />
            <Text style={styles.heroChipText}>
              {kept >= 0 ? t.home.incomeKept(kept) : t.home.moreThanIncome(-kept)}
            </Text>
          </View>
        ) : null}
      </Pressable>

      {/* Lesson 51: type "tea 20 cash" and save, without opening the form. */}
      <QuickAddBar />

      {/* Lesson 40: a notification can be swiped away; the waiting SMS are still one tap from Home. */}
      {smsWaiting > 0 ? (
        <Pressable
          onPress={() => navigation.navigate('SmsImport')}
          style={({ pressed }) => [styles.smsCard, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="chatbox-ellipses-outline" size={20} color={tints.mint.text} />
          <Text style={styles.smsCardText}>{t.sms.homeCard(smsWaiting)}</Text>
          <Ionicons name="chevron-forward" size={18} color={tints.mint.text} />
        </Pressable>
      ) : null}

      {/* Lesson 41: a card bill about to fall due; tapping opens the card with its Pay button. */}
      {cardBills.map(({ account, bill }) => {
        if (!bill) return null;
        const state = billState(t, bill);
        const tint = tints[state.tint];
        return (
          <Pressable
            key={account.id}
            onPress={() => navigation.navigate('CardDetail', { accountId: account.id })}
            style={({ pressed }) => [styles.smsCard, { backgroundColor: tint.fill }, pressed && styles.pressedSoft]}
            accessibilityRole="button"
          >
            <Ionicons name="card-outline" size={20} color={tint.text} />
            <Text style={[styles.smsCardText, { color: tint.text }]} numberOfLines={2}>
              {t.cards.homeDue(account.name, money(bill.remaining), state.label)}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={tint.text} />
          </Pressable>
        );
      })}

      {repeats > 0 ? (
        <Pressable
          onPress={() => navigation.navigate('Recurring')}
          style={({ pressed }) => [styles.smsCard, styles.repeatsCard, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="repeat-outline" size={20} color={tints.teal.text} />
          <Text style={[styles.smsCardText, styles.repeatsCardText]}>{t.repeats.homeCard(repeats)}</Text>
          <Ionicons name="chevron-forward" size={18} color={tints.teal.text} />
        </Pressable>
      ) : null}

      {reviewYear && yearReady ? (
        <Pressable
          onPress={() => navigation.navigate('YearReview', { year: reviewYear })}
          style={({ pressed }) => [styles.smsCard, styles.reviewCard, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="ribbon-outline" size={20} color={tints.lavender.text} />
          <Text style={[styles.smsCardText, styles.reviewCardText]}>{t.yearReview.homeCard(reviewYear)}</Text>
          <Ionicons name="chevron-forward" size={18} color={tints.lavender.text} />
        </Pressable>
      ) : null}

      {reviewMonth && reviewReady ? (
        <Pressable
          onPress={() => navigation.navigate('MonthReview', { month: reviewMonth })}
          style={({ pressed }) => [styles.smsCard, styles.reviewCard, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="calendar-outline" size={20} color={tints.lavender.text} />
          <Text style={[styles.smsCardText, styles.reviewCardText]}>{t.review.homeCard(formatMonth(reviewMonth))}</Text>
          <Ionicons name="chevron-forward" size={18} color={tints.lavender.text} />
        </Pressable>
      ) : null}

      {/* The first-run checklist sits right under the hero, where a new user looks first. */}
      {showGettingStarted ? <GettingStartedCard steps={steps} onStep={openStep} /> : null}

      {/* ----- 8.3 This month, in four tints ----- */}
      <View style={styles.grid}>
        <SummaryTile label={t.home.income} value={money(flow.income)} tint="mint" onPress={openInsights} />
        <SummaryTile
          label={t.home.spent}
          value={money(flow.spent)}
          note={spentNote}
          tint="peach"
          onPress={openExpenses}
        />
      </View>
      <View style={[styles.grid, styles.gridLast]}>
        {noIncome ? (
          <SummaryTile
            label={t.home.saved}
            value={t.home.noIncomeYet}
            note={t.home.addIncome}
            tint="lavender"
            onPress={() => addTransaction('income')}
          />
        ) : (
          // Over is a warning, so it wears the rose tint; Saved stays calm lavender.
          <SummaryTile
            label={flow.saved >= 0 ? t.home.saved : t.home.over}
            value={money(Math.abs(flow.saved))}
            tint={flow.saved >= 0 ? 'lavender' : 'rose'}
            onPress={openInsights}
          />
        )}
        <SummaryTile
          label={t.home.setAside}
          value={money(flow.setAside)}
          tint="sand"
          onPress={() => navigation.navigate('Goals')}
        />
      </View>

      {budgetLoading ? null : safe ? (
        <SafeToSpendCard
          safe={safe}
          money={money}
          onPress={safe.basis === 'budget' ? () => navigation.navigate('Budget') : openInsights}
        />
      ) : showGettingStarted ? null : (
        // Nothing to measure against yet: one quiet prompt (the checklist already asks, when it shows).
        <Pressable
          onPress={() => navigation.navigate('Budget')}
          style={({ pressed }) => [styles.goalEmpty, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="wallet-outline" size={20} color={colors.primaryLight} />
          <Text style={styles.goalEmptyText}>{t.safe.setUp}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      )}

      <BudgetAlertBanner alerts={alerts} onPress={() => navigation.navigate('Budget')} />

      {/* ----- 8.4 Quick actions: coloured like the rows they create ----- */}
      <View style={styles.actions}>
        <QuickAction
          icon="remove-circle-outline"
          label={t.kinds.expense}
          color={colors.danger}
          onPress={() => addTransaction('expense')}
        />
        <QuickAction
          icon="add-circle-outline"
          label={t.kinds.income}
          color={colors.primary}
          onPress={() => addTransaction('income')}
        />
        <QuickAction
          icon="swap-horizontal-outline"
          label={t.kinds.transfer}
          color={colors.transfer}
          onPress={() => addTransaction('transfer')}
        />
        <QuickAction
          icon="document-outline"
          label={t.home.import}
          color={colors.warning}
          onPress={() => navigation.navigate('ImportExpenses')}
        />
      </View>

      {/* ----- 8.5 The first active goal; the rest live on the Goals screen ----- */}
      {goals.length > 0 ? (
        <GoalCard summary={goals[0]} onPress={() => navigation.navigate('Goals')} />
      ) : (
        <Pressable
          onPress={() => navigation.navigate('AddEditGoal')}
          style={({ pressed }) => [styles.goalEmpty, pressed && styles.pressedSoft]}
          accessibilityRole="button"
        >
          <Ionicons name="flag-outline" size={20} color={colors.primaryLight} />
          <Text style={styles.goalEmptyText}>{t.home.firstGoal}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      )}

      {/* ----- 8.6 Recent ----- */}
      <Card
        title={t.home.recent}
        action={{
          label: t.common.seeAll,
          onPress: () => navigation.navigate('Tabs', { screen: 'Expenses' }),
        }}
        style={styles.recent}
      >
        {recent.length === 0 ? (
          // The same chip recipe as the hero's "Add your accounts", in mint on white: an empty
          // Recent used to be a dead end (audit, first-time-user list).
          <View style={styles.emptyRecent}>
            <Text style={styles.emptyRecentText}>{t.home.noTransactions}</Text>
            <Pressable
              onPress={() => addTransaction('expense')}
              style={({ pressed }) => [styles.addPill, styles.emptyRecentChip, pressed && styles.addPillPressed]}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={14} color={colors.primaryLight} />
              <Text style={styles.addPillText}>{t.home.addFirstExpense}</Text>
            </Pressable>
          </View>
        ) : (
          recent.map((item, index) => (
            <ExpenseItem key={item.id} expense={item} onPress={openExpense} variant="plain" first={index === 0} />
          ))
        )}
      </Card>

      {upcomingAll.length > 0 ? (
        <Card
          title={t.home.upcoming}
          // Lesson 46: the whole month of dues; Rules are one tap from there.
          action={{ label: t.calendar.open, onPress: () => navigation.navigate('BillCalendar') }}
        >
          {upcomingAll.map(({ key, title, hint, amount, income, entered, addRuleId, icon, tint }, index) => (
            <View key={key} style={[styles.upcomingRow, index > 0 && styles.rowDivider]}>
              <IconTile icon={icon} color={tints[tint].text} tint={tints[tint].fill} />
              <View style={styles.upcomingText}>
                <Text style={styles.upcomingTitle} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={styles.upcomingHint}>{hint}</Text>
              </View>
              <Text style={[styles.upcomingAmount, income && styles.incomeText, entered && styles.mutedText]}>
                {formatSignedCurrency(amount, income ? 'in' : 'out')}
              </Text>
              {addRuleId ? (
                <Pressable
                  onPress={() => navigation.navigate('AddEditExpense', { ruleId: addRuleId })}
                  style={({ pressed }) => [styles.addPill, pressed && styles.addPillPressed]}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.common.add} ${title}`}
                >
                  <Text style={styles.addPillText}>{t.common.add}</Text>
                </Pressable>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

/** A month tile. `value` arrives formatted (or masked, or a phrase); `note` is one small line under it. */
function SummaryTile({
  label,
  value,
  note,
  tint,
  onPress,
}: {
  label: string;
  value: string;
  note?: string;
  tint: TintName;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: tints[tint].fill }, pressed && styles.tilePressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}${note ? `, ${note}` : ''}. Opens the details`}
    >
      <Text style={[styles.tileLabel, { color: tints[tint].text }]}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
      {note ? (
        <Text style={[styles.tileNote, { color: tints[tint].text }]} numberOfLines={1}>
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}

function QuickAction({
  icon,
  label,
  color,
  onPress,
}: {
  icon: IoniconName;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function GoalCard({ summary, onPress }: { summary: GoalSummary; onPress: () => void }) {
  const t = useT();
  const { goal } = summary;
  const pace =
    summary.neededPerMonth !== null
      ? t.goals.perMonth(formatCurrencyShort(summary.neededPerMonth))
      : describePace(summary);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.goal, pressed && styles.pressedSoft]}
      accessibilityRole="button"
      accessibilityLabel={t.goals.percentSaved(goal.title, summary.percent)}
    >
      <ProgressRing percent={summary.percent} />
      <View style={styles.goalText}>
        <Text style={styles.goalTitle} numberOfLines={1}>
          {goal.title}
        </Text>
        <Text style={styles.goalCaption} numberOfLines={1}>
          {t.goals.of(formatCurrencyShort(summary.saved), formatCurrencyShort(goal.targetAmount))} · {pace}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Screen pads 16 on top; the spec's 26 below the status bar is the other 10.
  top: { paddingTop: layout.screenTop - spacing.md },
  // ----- 8.1 header -----
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: layout.block },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  whoPressed: { opacity: 0.7 },
  headerText: { flex: 1 },
  greeting: { ...type.greeting, color: colors.textMuted },
  name: { ...type.name, color: colors.text },
  bell: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.control,
  },
  bellPressed: { backgroundColor: colors.edgeHighlight },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  badgeText: { color: colors.white, fontSize: 9, fontWeight: '800' },
  // ----- 8.2 balance card -----
  hero: {
    backgroundColor: colors.hero,
    borderRadius: radius.hero,
    padding: 20,
    marginBottom: layout.block,
    overflow: 'hidden',
  },
  // Both rings share one centre, measured off the spec's frame: 71px in from the right, 64px down.
  rings: { position: 'absolute', top: 64, right: 71, width: 0, height: 0 },
  ringOuter: {
    position: 'absolute',
    width: 190,
    height: 190,
    left: -95,
    top: -95,
    borderRadius: radius.full,
    borderWidth: 26,
    borderColor: colors.whiteFaint,
  },
  ringInner: {
    position: 'absolute',
    width: 70,
    height: 70,
    left: -35,
    top: -35,
    borderRadius: radius.full,
    borderWidth: 12,
    borderColor: colors.whiteFaint,
  },
  heroPressed: { backgroundColor: colors.heroPressed },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroLabel: { fontSize: 13, fontWeight: '600', color: colors.onPrimaryMuted, flex: 1 },
  eye: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginVertical: -6 },
  heroValue: { ...type.balance, color: colors.white, marginTop: 4 },
  heroLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, marginTop: 2 },
  heroMeta: { fontSize: 12, fontWeight: '600', color: colors.onPrimaryMuted },
  heroChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    marginTop: 10,
  },
  heroChipText: { ...type.chip, color: colors.white },
  // ----- 8.3 tiles -----
  grid: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.grid },
  gridLast: { marginBottom: layout.block },
  tile: { flex: 1, minHeight: 64, borderRadius: radius.tile, paddingVertical: 11, paddingHorizontal: 14 },
  tilePressed: { opacity: 0.7 },
  tileLabel: { ...type.label },
  tileValue: { ...type.stat, color: colors.text, marginTop: 2 },
  tileNote: { fontSize: 11.5, fontWeight: '700', marginTop: 2 },
  // ----- 8.4 quick actions -----
  actions: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.block },
  action: {
    flex: 1,
    height: 68,
    borderRadius: radius.tile,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    ...shadow.card,
  },
  actionPressed: { backgroundColor: colors.background },
  actionLabel: { ...type.label, color: colors.text },
  // ----- 8.5 goal card -----
  goal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  goalText: { flex: 1 },
  goalTitle: { ...type.cardTitle, color: colors.text },
  goalCaption: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  // "Set your first goal": the same footprint, outlined in dashes instead of filled.
  smsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    borderRadius: radius.card,
    backgroundColor: tints.mint.fill,
    paddingHorizontal: spacing.md,
    marginBottom: layout.block,
  },
  smsCardText: { ...type.listTitle, flex: 1, color: tints.mint.text },
  reviewCard: { backgroundColor: tints.lavender.fill },
  repeatsCard: { backgroundColor: tints.teal.fill },
  repeatsCardText: { color: tints.teal.text },
  reviewCardText: { color: tints.lavender.text },
  goalEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 80,
    borderRadius: radius.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginBottom: layout.block,
  },
  goalEmptyText: { ...type.cardTitle, flex: 1, color: colors.text },
  pressedSoft: { backgroundColor: colors.background },
  // ----- 8.6 Recent -----
  recent: { paddingTop: 12, paddingBottom: 4 },
  emptyRecent: { alignItems: 'center', gap: spacing.sm + 2, paddingTop: spacing.sm, paddingBottom: spacing.md },
  emptyRecentText: { fontSize: 14, fontWeight: '600', color: colors.textMuted, textAlign: 'center' },
  emptyRecentChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 },
  // ----- upcoming (not in the spec's frame; same row recipe as 8.6) -----
  upcomingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 6 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  upcomingText: { flex: 1 },
  upcomingTitle: { ...type.listTitle, color: colors.text },
  upcomingHint: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  upcomingAmount: { ...type.listAmount, color: colors.text },
  incomeText: { color: colors.primaryLight },
  mutedText: { color: colors.textMuted },
  addPill: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  addPillPressed: { backgroundColor: colors.primarySoftPressed },
  addPillText: { fontSize: 12.5, fontWeight: '800', color: colors.primaryLight },
});
