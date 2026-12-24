import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Platform, Pressable, StyleSheet, UIManager, View } from 'react-native';
import { Text } from '@/components/Text';
import { PrivacyLink } from '@/components/PrivacyLink';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { IconTile } from '@/components/IconTile';
import { ProfileAvatar } from '@/features/profile/components/ProfileAvatar';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectAppLockEnabled, setAppLock } from '@/features/appLock/appLockSlice';
import { LOCK_AFTER_MS } from '@/features/appLock/lockPolicy';
import { selectNetWorth } from '@/features/accounts/selectors';
import { selectAuthLoading, selectAuthUser, signOutUser } from '@/features/auth/authSlice';
import { selectHasBudget } from '@/features/budgets/selectors';
import { selectCategoryOptions } from '@/features/categories/selectors';
import { selectGoals } from '@/features/goals/goalsSlice';
import { selectHousehold } from '@/features/household/householdSlice';
import { selectLedgerScope } from '@/features/household/selectors';
import { selectLoans } from '@/features/loans/loansSlice';
import { selectTotalOwedToYou } from '@/features/splits/selectors';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import { applyLanguage, useT } from '@/i18n';
import { lockSupport, unlockWithDevice } from '@/services/biometrics';
import { AppUpdates } from '../components/AppUpdates';
import type { RootStackParamList } from '@/navigation/types';
import { colors, layout, radius, shadow, spacing, tints, type, type TintName } from '@/theme';
import { capitalizeWords, formatCurrencyShort } from '@/utils/format';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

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
  /** a unique key per row (the route is not unique once rows can be actions) */
  key: string;
  /** where the row goes; or `onPress` for a row that does something in place (Language) */
  route?: SettingsRoute;
  onPress?: () => void;
  /** red tile for the destructive tool */
  danger?: boolean;
}

interface SettingsSection {
  key: string;
  title: string;
  icon: IoniconName;
  /** the section's tint pair (lesson 27): its header chip and its rows' icon chips */
  tint: TintName;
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
  const dialog = useDialog();
  const toast = useToast();
  const user = useAppSelector(selectAuthUser);
  const loading = useAppSelector(selectAuthLoading);
  const hasBudget = useAppSelector(selectHasBudget);
  const accounts = useAppSelector(selectAccounts);
  const netWorth = useAppSelector(selectNetWorth);
  const rules = useAppSelector(selectRecurringRules);
  const loans = useAppSelector(selectLoans);
  const goals = useAppSelector(selectGoals);
  const owedToYou = useAppSelector(selectTotalOwedToYou);
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const scope = useAppSelector(selectLedgerScope);
  const household = useAppSelector(selectHousehold);
  const appLock = useAppSelector(selectAppLockEnabled);
  // Which sections are folded; everything starts open. Reset in the handler, never in an effect.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

  const initial = (user?.displayName ?? user?.email ?? '?').charAt(0).toUpperCase();
  const openLoans = loans.filter((loan) => !loan.closed).length;
  const openGoals = goals.filter((goal) => !goal.closed).length;
  const t = useT();
  // One row from its dictionary pair: [title, subtitle].
  const row = (
    key: keyof typeof t.settings.rows,
    icon: IoniconName,
    route: SettingsRoute | undefined,
    extra: Partial<SettingsRow> = {},
  ): SettingsRow => {
    const [title, subtitle] = t.settings.rows[key] as string[];
    return { key, icon, title, subtitle, route, ...extra };
  };

  // Lesson 35: two choices, so a dialog with two buttons; the choice is saved on this phone.
  const chooseLanguage = async () => {
    const picked = await dialog.show({
      title: t.language.title,
      message: t.language.followsPhone,
      icon: 'language-outline',
      actions: [{ label: t.language.english }, { label: t.language.tamil }],
    });
    if (picked === 0) applyLanguage(dispatch, 'en');
    if (picked === 1) applyLanguage(dispatch, 'ta');
  };

  // Lesson 36: both directions ask the phone first. Turning it ON proves the prompt works on this
  // phone before the app depends on it; turning it OFF must not be one tap for whoever picked it up.
  const toggleAppLock = async () => {
    if (!appLock && (await lockSupport()) === 'noScreenLock') {
      await dialog.alert(t.appLock.noScreenLockTitle, t.appLock.noScreenLockMessage, { icon: 'lock-open-outline' });
      return;
    }
    const result = await unlockWithDevice(t.appLock.confirmPrompt, t.common.cancel);
    if (result !== 'unlocked') return;
    setAppLock(dispatch, !appLock);
    toast.show(
      appLock
        ? { title: t.appLock.offToast, icon: 'lock-open-outline' }
        : { title: t.appLock.onToast, detail: t.appLock.onDetail(LOCK_AFTER_MS / 1000), icon: 'lock-closed-outline' },
    );
  };

  // Every SettingsRoute takes no params. Spelled as one signature because TypeScript gives up
  // matching a union this wide (40+ routes) against navigate()'s overloads, though each one fits.
  const openRoute = (route: SettingsRoute) => (navigation.navigate as (screen: SettingsRoute) => void)(route);

  const sections: SettingsSection[] = [
    {
      key: 'money',
      title: t.settings.sections.money,
      icon: 'wallet-outline',
      tint: 'mint',
      rows: [
        row('accounts', 'business-outline', 'Accounts', {
          value: accounts.length > 0 ? `${accounts.length} · ${formatCurrencyShort(netWorth)}` : t.common.none,
        }),
        row('recurring', 'repeat-outline', 'Recurring', { value: t.settings.rules(rules.length) }),
        // Lesson 46: every due date of the month in one view.
        row('calendar', 'calendar-outline', undefined, { onPress: () => navigation.navigate('BillCalendar') }),
        // Lesson 48: 80C / 80D / NPS by financial year.
        row('tax', 'receipt-outline', 'Tax'),
        // Lesson 49: a trip or an occasion, totalled across categories.
        row('tags', 'pricetag-outline', 'Tags'),
        // Lesson 50: months of living the reachable money covers.
        row('emergency', 'umbrella-outline', 'EmergencyFund'),
        // Lesson 52: mileage and cost per km.
        row('fuel', 'speedometer-outline', 'Fuel'),
        // Lesson 54: funds, shares, gold and FDs with their value.
        row('investments', 'trending-up-outline', 'Investments'),
        row('loans', 'calculator-outline', 'Loans', {
          value: openLoans > 0 ? t.settings.open(openLoans) : t.common.none,
        }),
        row('goals', 'flag-outline', 'Goals', { value: openGoals > 0 ? t.settings.active(openGoals) : t.common.none }),
        row('splits', 'people-outline', 'Splits', {
          value: owedToYou > 0 ? formatCurrencyShort(owedToYou) : t.common.none,
        }),
        row('budget', 'speedometer-outline', 'Budget', {
          subtitle: hasBudget ? t.settings.rows.budgetOn : t.settings.rows.budget[1],
          value: hasBudget ? t.common.on : t.common.off,
        }),
        row('categories', 'pricetags-outline', 'Categories', { value: t.settings.shown(categoryOptions.length) }),
      ],
    },
    {
      key: 'insights',
      title: t.settings.sections.insights,
      icon: 'analytics-outline',
      tint: 'lavender',
      rows: [
        row('reports', 'trending-up-outline', 'Reports'),
        // Lessons 42 and 45: last month against the one before; net worth month by month.
        row('review', 'calendar-number-outline', undefined, { onPress: () => navigation.navigate('MonthReview') }),
        // Lesson 53: the whole year.
        row('yearReview', 'ribbon-outline', undefined, { onPress: () => navigation.navigate('YearReview') }),
        row('netWorth', 'stats-chart-outline', 'NetWorth'),
      ],
    },
    {
      key: 'sharing',
      title: t.settings.sections.sharing,
      icon: 'people-outline',
      tint: 'sand',
      rows: [
        row('household', 'home-outline', 'Household', {
          value: scope && !scope.own ? scope.label : t.settings.members(household.members.length),
        }),
      ],
    },
    {
      key: 'data',
      title: t.settings.sections.data,
      icon: 'server-outline',
      tint: 'sky',
      rows: [
        row('import', 'document-text-outline', 'ImportExpenses'),
        row('smsImport', 'chatbox-ellipses-outline', 'SmsImport'),
        row('backup', 'cloud-upload-outline', 'Backup'),
        row('dataTools', 'trash-outline', 'DataTools', { danger: true }),
      ],
    },
    {
      // Lesson 35: the language lives with the app's own settings, not with the money.
      key: 'app',
      title: t.settings.sections.app,
      icon: 'phone-portrait-outline',
      tint: 'teal',
      rows: [
        {
          key: 'language',
          icon: 'language-outline',
          title: t.language.title,
          subtitle: t.language.subtitle,
          value: t.language.name,
          onPress: chooseLanguage,
        },
        {
          key: 'appLock',
          icon: appLock ? 'lock-closed-outline' : 'lock-open-outline',
          title: t.appLock.title,
          subtitle: t.appLock.subtitle,
          value: appLock ? t.common.on : t.common.off,
          onPress: () => void toggleAppLock(),
        },
      ],
    },
  ];

  // Ask first: signing out by a stray tap means typing the password again.
  const signOut = async () => {
    const confirmed = await dialog.confirm({
      title: t.settings.signOutTitle,
      message: t.settings.signOutMessage,
      icon: 'log-out-outline',
      confirmLabel: t.settings.signOut,
      cancelLabel: t.settings.stay,
      destructive: true,
    });
    if (confirmed) dispatch(signOutUser());
  };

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
    // No navigator header (lesson 27): the screen draws its own title, like Insights and Expenses.
    <Screen scroll edges={['top']}>
      <Text style={styles.screenTitle} accessibilityRole="header">
        {t.settings.title}
      </Text>
      {/* ----- profile: who, and which ledger ----- */}
      {/* The whole card opens Profile (lesson 27); the ledger pill inside keeps its own tap. */}
      <Pressable
        onPress={() => navigation.navigate('Profile')}
        style={({ pressed }) => [styles.profile, pressed && styles.profilePressed]}
        accessibilityRole="button"
        accessibilityLabel={t.settings.openProfile}
      >
        <ProfileAvatar initial={initial} />
        <View style={styles.profileText}>
          <Text style={styles.name} numberOfLines={1}>
            {capitalizeWords(user?.displayName ?? '') || t.settings.anonymous}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email}
          </Text>
        </View>
        {/* Only when viewing SOMEONE ELSE'S ledger (lesson 27): on your own it said nothing new.
            Sand, so "whose money am I looking at?" stands out; tap to switch back in Household. */}
        {scope && !scope.own ? (
          <Pressable
            onPress={() => navigation.navigate('Household')}
            style={styles.ledgerPill}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t.settings.viewing(scope.label)}
          >
            <Ionicons name="home-outline" size={12} color={tints.sand.text} />
            <Text style={styles.ledgerPillText} numberOfLines={1}>
              {scope.label}
            </Text>
          </Pressable>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>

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
              accessibilityLabel={t.settings.sectionItems(section.title, section.rows.length)}
            >
              <View style={[styles.sectionIcon, { backgroundColor: tints[section.tint].fill }]}>
                <Ionicons name={section.icon} size={16} color={tints[section.tint].text} />
              </View>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {/* No visible count: a bare "5" next to a title reads like an unread badge (audit L14).
                  The accessibility label above still says "Money, 5 items" for screen readers. */}
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
            </Pressable>

            {open
              ? section.rows.map((item) => (
                  <View key={item.key}>
                    <View style={styles.divider} />
                    <MenuRow
                      row={item}
                      tint={section.tint}
                      onPress={() => {
                        if (item.onPress) item.onPress();
                        else if (item.route) openRoute(item.route);
                      }}
                    />
                  </View>
                ))
              : null}
          </View>
        );
      })}

      {/* Sign out is a compact centred pill in the "spent" peach (lesson 27), not a full-width
          button: it is the last thing on the page and should not shout. Signing out triggers the
          auth listener, which swaps the navigator back to Login and wipes every data slice. */}
      <Pressable
        onPress={signOut}
        disabled={loading}
        style={({ pressed }) => [styles.signOut, pressed && styles.signOutPressed]}
        accessibilityRole="button"
        accessibilityState={{ busy: loading }}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.danger} />
        ) : (
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        )}
        <Text style={styles.signOutText}>{t.settings.signOut}</Text>
      </Pressable>

      {/* A quiet brand line instead of the big wordmark tile. */}
      <Text style={styles.footer}>{t.settings.footer}</Text>
      <PrivacyLink />
      {/* Which JavaScript is running, and a manual "Check for updates" (lesson 34). */}
      <AppUpdates />
    </Screen>
  );
}

function MenuRow({ row, tint, onPress }: { row: SettingsRow; tint: TintName; onPress: () => void }) {
  const pair = tints[row.danger ? 'peach' : tint];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={row.value ? `${row.title}, ${row.value}` : row.title}
    >
      <IconTile icon={row.icon} color={pair.text} tint={pair.fill} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{row.title}</Text>
        {/* Lesson 27: one short line per row, so the list scans like the spec's 8.6 rows. */}
        <Text style={styles.rowSubtitle} numberOfLines={1}>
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
  // Screen pads 16 on top; the spec's 26 below the status bar is the other 10.
  screenTitle: { ...type.screenTitle, color: colors.text, marginTop: 10, marginBottom: 14 },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  profilePressed: { backgroundColor: colors.pressed },
  profileText: { flex: 1 },
  name: { ...type.cardTitle, color: colors.text },
  email: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  ledgerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: tints.sand.fill,
    maxWidth: 140,
  },
  ledgerPillText: { fontSize: 11.5, fontWeight: '800', color: tints.sand.text },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    marginBottom: layout.block,
    overflow: 'hidden',
    ...shadow.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  sectionIcon: { width: 28, height: 28, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { ...type.cardTitle, flex: 1, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: spacing.md },
  divider: { height: 1, backgroundColor: colors.divider, marginHorizontal: spacing.md },
  rowPressed: { backgroundColor: colors.pressed },
  rowBody: { flex: 1 },
  rowTitle: { ...type.listTitle, color: colors.text },
  rowSubtitle: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  rowValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    maxWidth: 110,
    textAlign: 'right',
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: radius.full,
    backgroundColor: colors.dangerSoft,
    marginTop: spacing.xs,
    marginBottom: 14,
  },
  signOutPressed: { backgroundColor: colors.dangerSoftPressed },
  signOutText: { fontSize: 14, fontWeight: '800', color: colors.danger },
  footer: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
});
