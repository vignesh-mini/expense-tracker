import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import {
  requestPasswordReset,
  selectAuthLoading,
  selectAuthUser,
  signOutUser,
  updateDisplayName,
} from '@/features/auth/authSlice';
import { selectLedgerScope } from '@/features/household/selectors';
import { colors, layout, radius, shadow, spacing, tints, type, type TintName } from '@/theme';
import { capitalizeWords, formatMonth } from '@/utils/format';
import { selectProfileStats } from '../selectors';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const MAX_NAME = 40;

/**
 * Profile (lesson 27): who you are in the app, opened by tapping your name on
 * Home or your card in Settings. Top to bottom:
 *
 *   identity   avatar, name, email, "Member since"
 *   your name  rename yourself (the Home greeting and household invites use it)
 *   snapshot   four tint tiles counting what you have built
 *   ledger     which ledger you are looking at, and a way to switch
 *   security   a password reset email and sign out, each confirmed first
 *
 * Like Home it holds almost no logic: the numbers come from `selectProfileStats`
 * (a memoized selector over the pure `summarizeProfile`), the rename and the
 * reset are auth thunks the screen awaits with `.unwrap()`.
 */
export function ProfileScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const user = useAppSelector(selectAuthUser);
  const signingOut = useAppSelector(selectAuthLoading);
  const stats = useAppSelector(selectProfileStats);
  const scope = useAppSelector(selectLedgerScope);

  const savedName = user?.displayName ?? '';
  const [name, setName] = useState(savedName);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const dirty = name.trim() !== savedName.trim();

  const displayName = capitalizeWords(savedName) || 'Your name';
  const initial = (savedName || user?.email || '?').trim().charAt(0).toUpperCase();
  const memberSince = user?.createdAt ? formatMonth(user.createdAt.slice(0, 7)) : null;

  async function saveName() {
    const next = name.trim();
    if (!next) {
      setNameError('Enter a name');
      return;
    }
    setNameError(undefined);
    setSavingName(true);
    try {
      await dispatch(updateDisplayName(next)).unwrap();
      void dialog.alert('Name updated', `You are ${capitalizeWords(next)} everywhere in the app now.`, {
        tone: 'success',
      });
    } catch (error) {
      void dialog.alert('Could not update your name', String(error), { tone: 'danger' });
    } finally {
      setSavingName(false);
    }
  }

  async function resetPassword() {
    const email = user?.email;
    if (!email) return;
    const confirmed = await dialog.confirm({
      title: 'Change your password?',
      message: `We will email a password reset link to ${email}.`,
      icon: 'key-outline',
      confirmLabel: 'Yes, send',
      cancelLabel: 'No',
    });
    if (!confirmed) return;
    try {
      await dispatch(requestPasswordReset(email)).unwrap();
      void dialog.alert('Check your inbox', `A reset link is on its way to ${email}.`, { icon: 'mail-open-outline' });
    } catch (error) {
      void dialog.alert('Could not send the email', String(error), { tone: 'danger' });
    }
  }

  async function signOut() {
    const confirmed = await dialog.confirm({
      title: 'Sign out?',
      message: 'You will need your email and password to sign back in.',
      icon: 'log-out-outline',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay',
      destructive: true,
    });
    if (confirmed) dispatch(signOutUser());
  }

  return (
    <Screen scroll edges={['bottom']}>
      {/* ----- identity ----- */}
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {user?.email}
        </Text>
        {memberSince ? (
          <View style={styles.sincePill}>
            <Ionicons name="calendar-outline" size={12} color={colors.primaryLight} />
            <Text style={styles.sinceText}>Member since {memberSince}</Text>
          </View>
        ) : null}
      </View>

      {/* ----- rename ----- */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your name</Text>
        <Text style={styles.cardHint}>Shown on Home and to the people you share your ledger with.</Text>
        <TextField
          labelIcon="person-outline"
          label="Display name"
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={MAX_NAME}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => (dirty ? void saveName() : undefined)}
        />
        <Button
          title="Save name"
          size="sm"
          variant="secondary"
          icon="checkmark"
          iconPosition="left"
          onPress={saveName}
          loading={savingName}
          disabled={!dirty}
          style={styles.saveName}
        />
      </View>

      {/* ----- snapshot: the Home tile recipe, four tints ----- */}
      <Text style={styles.sectionLabel}>Your Kanaku so far</Text>
      <View style={styles.grid}>
        <StatTile label="Transactions" value={String(stats.transactions)} tint="mint" />
        <StatTile label="Accounts" value={String(stats.accounts)} tint="lavender" />
      </View>
      <View style={[styles.grid, styles.gridLast]}>
        <StatTile label="Active goals" value={String(stats.activeGoals)} tint="sand" />
        <StatTile
          label="Tracking since"
          value={stats.trackingSince ? formatMonth(stats.trackingSince) : '—'}
          tint="peach"
        />
      </View>

      {/* ----- ledger and security: Settings' row recipe ----- */}
      <View style={[styles.card, styles.listCard]}>
        <Row
          icon="home-outline"
          tint="sand"
          title="Ledger"
          subtitle={scope && !scope.own ? `Viewing ${scope.label}` : 'Your own ledger'}
          onPress={() => navigation.navigate('Household')}
          first
        />
        <Row
          icon="key-outline"
          tint="lavender"
          title="Change password"
          subtitle="We email you a reset link"
          onPress={resetPassword}
        />
        <Row
          icon="log-out-outline"
          tint="peach"
          title="Sign out"
          subtitle="See you soon"
          onPress={signOut}
          busy={signingOut}
          danger
        />
      </View>
    </Screen>
  );
}

function StatTile({ label, value, tint }: { label: string; value: string; tint: TintName }) {
  return (
    <View style={[styles.tile, { backgroundColor: tints[tint].fill }]}>
      <Text style={[styles.tileLabel, { color: tints[tint].text }]}>{label}</Text>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {value}
      </Text>
    </View>
  );
}

function Row({
  icon,
  tint,
  title,
  subtitle,
  onPress,
  first = false,
  busy = false,
  danger = false,
}: {
  icon: IoniconName;
  tint: TintName;
  title: string;
  subtitle: string;
  onPress: () => void;
  first?: boolean;
  busy?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [styles.row, !first && styles.rowDivider, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityState={{ busy }}
    >
      <IconTile icon={icon} color={tints[tint].text} tint={tints[tint].fill} />
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, danger && styles.danger]}>{title}</Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={colors.danger} />
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: 'center', paddingTop: spacing.sm, marginBottom: 20 },
  // primaryText, not primary: white on #0B8A5F is 4.4:1, just under AA (spec 4.6).
  avatar: {
    width: 76,
    height: 76,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: colors.surface,
    ...shadow.control,
  },
  avatarText: { fontSize: 30, fontWeight: '800', color: colors.white },
  name: { ...type.name, fontSize: 22, color: colors.text, marginTop: 12 },
  email: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  sincePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
  },
  sinceText: { fontSize: 12, fontWeight: '700', color: colors.primaryLight },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: layout.block,
    ...shadow.card,
  },
  listCard: { paddingVertical: 2 },
  cardTitle: { ...type.cardTitle, color: colors.text },
  cardHint: { ...type.caption, color: colors.textMuted, marginTop: 2, marginBottom: spacing.md },
  saveName: { alignSelf: 'flex-end', marginTop: -spacing.xs },
  sectionLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', gap: layout.grid, marginBottom: layout.grid },
  gridLast: { marginBottom: layout.block },
  tile: { flex: 1, minHeight: 64, borderRadius: radius.tile, paddingVertical: 11, paddingHorizontal: 14 },
  tileLabel: { ...type.label },
  tileValue: { ...type.stat, color: colors.text, marginTop: 2 },
  // The -16 margins let the pressed tint reach the card's edges.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowPressed: { backgroundColor: colors.pressed },
  rowBody: { flex: 1 },
  rowTitle: { ...type.listTitle, color: colors.text },
  rowSubtitle: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  danger: { color: colors.danger },
});
