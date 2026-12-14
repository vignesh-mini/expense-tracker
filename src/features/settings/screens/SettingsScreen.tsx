import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { IconTile } from '@/components/IconTile';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { selectAuthLoading, selectAuthUser, signOutUser } from '@/features/auth/authSlice';
import { selectHasBudget } from '@/features/budgets/selectors';
import { colors, radius, spacing, typography } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export function SettingsScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const loading = useAppSelector(selectAuthLoading);
  const hasBudget = useAppSelector(selectHasBudget);
  const initial = (user?.displayName ?? user?.email ?? '?').charAt(0).toUpperCase();

  return (
    // Lesson 25 added a row too many for one screen: scroll, with room for the floating tab bar.
    <Screen scroll edges={[]}>
      <View style={styles.card}>
        <PrimaryGradient style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </PrimaryGradient>
        <Text style={styles.name}>{user?.displayName ?? 'Anonymous'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <View style={styles.menu}>
        <MenuRow
          icon="business-outline"
          title="Accounts"
          subtitle="Cash, bank, cards: balances and net worth"
          onPress={() => navigation.navigate('Accounts')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="repeat-outline"
          title="Recurring & reminders"
          subtitle="Rent, salary, EMIs: entered for you, with a heads-up"
          onPress={() => navigation.navigate('Recurring')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="calculator-outline"
          title="Loans & debts"
          subtitle="What you owe, what others owe you, EMIs"
          onPress={() => navigation.navigate('Loans')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="flag-outline"
          title="Savings goals"
          subtitle="A target, a date, and how much a month gets you there"
          onPress={() => navigation.navigate('Goals')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="trending-up-outline"
          title="Reports & export"
          subtitle="Month by month, category trends, CSV for Excel or Sheets"
          onPress={() => navigation.navigate('Reports')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="cloud-upload-outline"
          title="Backup & restore"
          subtitle="One file with everything; bring it back on any phone"
          onPress={() => navigation.navigate('Backup')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="people-outline"
          title="Household"
          subtitle="Share your ledger with family; switch between ledgers"
          onPress={() => navigation.navigate('Household')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="wallet-outline"
          title="Monthly budget"
          subtitle={hasBudget ? 'Caps and alerts are on' : 'Not set'}
          onPress={() => navigation.navigate('Budget')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="document-text-outline"
          title="Import from notes"
          subtitle="Paste a month of expenses from your notes app"
          onPress={() => navigation.navigate('ImportExpenses')}
        />
        <View style={styles.divider} />
        <MenuRow
          icon="trash-outline"
          title="Data tools"
          subtitle="Remove income, accounts, rules, loans or goals to start over"
          onPress={() => navigation.navigate('DataTools')}
        />
      </View>

      {/* Signing out triggers the auth listener, which swaps the navigator
          back to the Login screen and wipes the expenses and budget slices. */}
      <Button title="Sign out" variant="secondary" onPress={() => dispatch(signOutUser())} loading={loading} />
    </Screen>
  );
}

function MenuRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: IoniconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
    >
      <IconTile icon={icon} color={colors.primaryLight} size={40} iconSize={20} />
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { fontSize: typography.title, fontWeight: '700', color: colors.white },
  name: { fontSize: typography.heading, fontWeight: '600', color: colors.text },
  email: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  menu: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
});
