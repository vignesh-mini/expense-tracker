import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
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
    <Screen edges={[]}>
      <View style={styles.card}>
        <PrimaryGradient style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </PrimaryGradient>
        <Text style={styles.name}>{user?.displayName ?? 'Anonymous'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <View style={styles.menu}>
        <MenuRow
          icon="wallet-outline"
          title="Monthly budget"
          subtitle={hasBudget ? 'Caps and alerts are on' : 'Not set'}
          onPress={() => navigation.navigate('Budget')}
        />
      </View>

      {/* Signing out triggers the auth listener, which swaps the navigator
          back to the Login screen and wipes the expenses and budget slices. */}
      <Button title="Sign out" variant="secondary" onPress={() => dispatch(signOutUser())} loading={loading} />

      <Text style={styles.footer}>
        Expense Tracker - a learning project built with Expo, Redux Toolkit and Firebase.
      </Text>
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
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} accessibilityRole="button">
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={20} color={colors.primaryLight} />
      </View>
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
  rowPressed: { backgroundColor: colors.surfaceElevated },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  footer: { marginTop: 'auto', textAlign: 'center', color: colors.textMuted, fontSize: typography.small },
});
