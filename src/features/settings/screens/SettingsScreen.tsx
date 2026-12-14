import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Image, LayoutAnimation, Platform, Pressable, StyleSheet, Text, UIManager, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { IconTile } from '@/components/IconTile';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectNetWorth } from '@/features/accounts/selectors';
import { selectAuthLoading, selectAuthUser, signOutUser } from '@/features/auth/authSlice';
import { selectHasBudget } from '@/features/budgets/selectors';
import { selectGoals } from '@/features/goals/goalsSlice';
import { selectHousehold } from '@/features/household/householdSlice';
import { selectLedgerScope } from '@/features/household/selectors';
import { selectLoans } from '@/features/loans/loansSlice';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { formatCurrencyShort } from '@/utils/format';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const LOGO = require('../../../../assets/logo.png');

/** Routes a settings row can open: the ones with no params. */
type SettingsRoute = {
  [K in keyof RootStackParamList]: RootStackParamList[K] extends undefined ? K : never;
}[keyof RootStackParamList];

interface SettingsRow {
  icon: IoniconName;
  title: string;
  subtitle: string;
  /** a short status on the right: "2 · ₹21k", "3 rules", "Off" */
  value?: string;
  route: SettingsRoute;
  /** red tile for the destructive tool */
  danger?: boolean;
}

interface SettingsSection {
  key: string;
  title: string;
  icon: IoniconName;
  color: string;
  tint: string;
  rows: SettingsRow[];
}

// Old-architecture Android needs opting in; on the new architecture the call is a no-op.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/**
 * Settings as grouped, collapsible sections (the pattern most finance apps
 * settled on): a profile card with the ledger you are on, then Money,
 * Insights, Sharing and Data. Every row carries a live status on the right,
 * read from the same selectors the feature screens use, so the page answers
 * "what do I have set up?" before you open anything.
 */
export function SettingsScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const loading = useAppSelector(selectAuthLoading);
  const hasBudget = useAppSelector(selectHasBudget);
  const accounts = useAppSelector(selectAccounts);
  const netWorth = useAppSelector(selectNetWorth);
  const rules = useAppSelector(selectRecurringRules);
  const loans = useAppSelector(selectLoans);
  const goals = useAppSelector(selectGoals);
  const scope = useAppSelector(selectLedgerScope);
  const household = useAppSelector(selectHousehold);
  // Which sections are folded; everything starts open. Reset in the handler, never in an effect.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

  const initial = (user?.displayName ?? user?.email ?? '?').charAt(0).toUpperCase();
  const openLoans = loans.filter((loan) => !loan.closed).length;
  const openGoals = goals.filter((goal) => !goal.closed).length;
  const count = (n: number, word: string) => (n === 0 ? 'None' : `${n} ${word}${n === 1 ? '' : 's'}`);

  const sections: SettingsSection[] = [
    {
      key: 'money',
      title: 'Money',
      icon: 'wallet-outline',
      color: colors.primaryLight,
      tint: colors.primarySoft,
      rows: [
        {
          icon: 'business-outline',
          title: 'Accounts',
          subtitle: 'Cash, bank, cards: balances and net worth',
          value: accounts.length > 0 ? `${accounts.length} · ${formatCurrencyShort(netWorth)}` : 'None',
          route: 'Accounts',
        },
        {
          icon: 'repeat-outline',
          title: 'Recurring & reminders',
          subtitle: 'Rent, salary, EMIs: entered for you, with a heads-up',
          value: count(rules.length, 'rule'),
          route: 'Recurring',
        },
        {
          icon: 'calculator-outline',
          title: 'Loans & debts',
          subtitle: 'What you owe, what others owe you, EMIs',
          value: openLoans > 0 ? `${openLoans} open` : 'None',
          route: 'Loans',
        },
        {
          icon: 'flag-outline',
          title: 'Savings goals',
          subtitle: 'A target, a date, and how much a month gets you there',
          value: openGoals > 0 ? `${openGoals} active` : 'None',
          route: 'Goals',
        },
        {
          icon: 'speedometer-outline',
          title: 'Monthly budget',
          subtitle: hasBudget ? 'Caps and alerts are on' : 'Set a cap for the month or per category',
          value: hasBudget ? 'On' : 'Off',
          route: 'Budget',
        },
      ],
    },
    {
      key: 'insights',
      title: 'Insights',
      icon: 'analytics-outline',
      color: colors.success,
      tint: colors.successSoft,
      rows: [
        {
          icon: 'trending-up-outline',
          title: 'Reports & export',
          subtitle: 'Month by month, category trends, CSV for Excel or Sheets',
          route: 'Reports',
        },
      ],
    },
    {
      key: 'sharing',
      title: 'Sharing',
      icon: 'people-outline',
      color: colors.warning,
      tint: colors.warningSoft,
      rows: [
        {
          icon: 'home-outline',
          title: 'Household',
          subtitle: 'Share your ledger with family; switch between ledgers',
          value: scope && !scope.own ? scope.label : count(household.members.length, 'member'),
          route: 'Household',
        },
      ],
    },
    {
      key: 'data',
      title: 'Data',
      icon: 'server-outline',
      color: colors.primary,
      tint: colors.primarySoft,
      rows: [
        {
          icon: 'document-text-outline',
          title: 'Import from notes',
          subtitle: 'Paste a month of expenses from your notes app',
          route: 'ImportExpenses',
        },
        {
          icon: 'cloud-upload-outline',
          title: 'Backup & restore',
          subtitle: 'One file with everything; bring it back on any phone',
          route: 'Backup',
        },
        {
          icon: 'trash-outline',
          title: 'Data tools',
          subtitle: 'Remove income, accounts, rules, loans or goals to start over',
          route: 'DataTools',
          danger: true,
        },
      ],
    },
  ];

  const toggle = (key: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <Screen scroll edges={[]}>
      {/* ----- profile: who, and which ledger ----- */}
      <View style={styles.profile}>
        <PrimaryGradient style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </PrimaryGradient>
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {user?.displayName ?? 'Anonymous'}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Household')}
          style={styles.ledgerPill}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Ledger: ${scope?.label ?? 'My ledger'}`}
        >
          <Ionicons name={scope && !scope.own ? 'home' : 'person'} size={12} color={colors.primaryLight} />
          <Text style={styles.ledgerPillText} numberOfLines={1}>
            {scope?.label ?? 'My ledger'}
          </Text>
        </Pressable>
      </View>

      {/* ----- sections ----- */}
      {sections.map((section) => {
        const open = !collapsed.has(section.key);
        return (
          <View key={section.key} style={styles.section}>
            <Pressable
              onPress={() => toggle(section.key)}
              style={({ pressed }) => [styles.sectionHeader, pressed && styles.rowPressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${section.title}, ${section.rows.length} items`}
            >
              <View style={[styles.sectionIcon, { backgroundColor: section.tint }]}>
                <Ionicons name={section.icon} size={16} color={section.color} />
              </View>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.rows.length}</Text>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
            </Pressable>

            {open
              ? section.rows.map((row) => (
                  <View key={row.route}>
                    <View style={styles.divider} />
                    <MenuRow row={row} accent={section.color} onPress={() => navigation.navigate(row.route)} />
                  </View>
                ))
              : null}
          </View>
        );
      })}

      {/* Signing out triggers the auth listener, which swaps the navigator
          back to the Login screen and wipes every data slice. */}
      <Button title="Sign out" variant="secondary" onPress={() => dispatch(signOutUser())} loading={loading} />
      {/* Brand footer: the logo, then the name in the accent, then the tagline. */}
      <View style={styles.footer}>
        <Image source={LOGO} style={styles.footerLogo} accessibilityLabel="Kanaku Vazhaku logo" />
        <Text style={styles.footerName}>Kanaku Vazhaku</Text>
        <Text style={styles.footerTagline}>Learn · Calculate · Grow</Text>
      </View>
    </Screen>
  );
}

function MenuRow({ row, accent, onPress }: { row: SettingsRow; accent: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={row.value ? `${row.title}, ${row.value}` : row.title}
    >
      <IconTile icon={row.icon} color={row.danger ? colors.danger : accent} size={40} iconSize={20} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{row.title}</Text>
        <Text style={styles.rowSubtitle} numberOfLines={2}>
          {row.subtitle}
        </Text>
      </View>
      {row.value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {row.value}
        </Text>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.raised,
  },
  avatar: { width: 52, height: 52, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: typography.heading, fontWeight: '700', color: colors.white },
  profileText: { flex: 1 },
  name: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  email: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  ledgerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    maxWidth: 140,
  },
  ledgerPillText: { fontSize: 11, fontWeight: '700', color: colors.primaryLight },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  sectionIcon: { width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sectionCount: { fontSize: typography.small, color: colors.textMuted, marginRight: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  rowValue: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    maxWidth: 110,
    textAlign: 'right',
  },
  footer: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.xl, marginBottom: spacing.sm },
  footerLogo: { width: 56, height: 56, borderRadius: 16, marginBottom: spacing.xs, ...shadow.glow },
  footerName: {
    fontSize: typography.body,
    fontWeight: '800',
    color: colors.primaryLight,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  footerTagline: { fontSize: 11, fontWeight: '600', color: colors.warning, letterSpacing: 1.5 },
});
