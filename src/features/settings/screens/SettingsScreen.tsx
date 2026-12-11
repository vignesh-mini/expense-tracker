import { StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { selectAuthLoading, selectAuthUser, signOutUser } from '@/features/auth/authSlice';
import { colors, radius, spacing, typography } from '@/theme';

export function SettingsScreen() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const loading = useAppSelector(selectAuthLoading);
  const initial = (user?.displayName ?? user?.email ?? '?').charAt(0).toUpperCase();

  return (
    <Screen edges={[]}>
      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name}>{user?.displayName ?? 'Anonymous'}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      {/* Signing out triggers the auth listener, which swaps the navigator
          back to the Login screen and wipes the expenses slice. */}
      <Button title="Sign out" variant="secondary" onPress={() => dispatch(signOutUser())} loading={loading} />

      <Text style={styles.footer}>
        Expense Tracker - a learning project built with Expo, Redux Toolkit and Firebase.
      </Text>
    </Screen>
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
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarText: { fontSize: typography.title, fontWeight: '700', color: colors.primaryDark },
  name: { fontSize: typography.heading, fontWeight: '600', color: colors.text },
  email: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  footer: { marginTop: 'auto', textAlign: 'center', color: colors.textMuted, fontSize: typography.small },
});
