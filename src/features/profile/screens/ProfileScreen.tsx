import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import {
  refreshVerification,
  requestPasswordReset,
  resendVerification,
  selectAuthLoading,
  selectAuthUser,
  signOutUser,
  updateDisplayName,
} from '@/features/auth/authSlice';
import { selectLedgerScope } from '@/features/household/selectors';
import { colors, layout, radius, shadow, spacing, tints, type, type TintName } from '@/theme';
import { capitalizeWords, formatMonth } from '@/utils/format';
import { ProfileAvatar } from '../components/ProfileAvatar';
import { pickProfilePhoto, type PhotoSource } from '../profilePhoto';
import { saveProfilePhoto, selectProfilePhoto, selectProfileSaving } from '../profileSlice';
import { selectProfileStats } from '../selectors';
import { useT } from '@/i18n';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const MAX_NAME = 40;

/**
 * Profile (lesson 27): who you are in the app, opened by tapping your name on
 * Home or your card in Settings. Top to bottom:
 *
 *   identity   a hero card: photo (tap to change or remove), name, email, "Member since"
 *   your name  rename yourself (the Home greeting and household invites use it)
 *   snapshot   four tint tiles counting what you have built
 *   ledger     which ledger you are looking at, and a way to switch
 *   security   a password reset email, sign out, and (lesson 31) the way to
 *              delete the account, each confirmed first
 *
 * Like Home it holds almost no logic: the numbers come from `selectProfileStats`
 * (a memoized selector over the pure `summarizeProfile`), the rename and the
 * reset are auth thunks the screen awaits with `.unwrap()`.
 */
export function ProfileScreen() {
  const t = useT();
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const user = useAppSelector(selectAuthUser);
  const [verifying, setVerifying] = useState(false);
  const signingOut = useAppSelector(selectAuthLoading);
  const stats = useAppSelector(selectProfileStats);
  const scope = useAppSelector(selectLedgerScope);
  const photo = useAppSelector(selectProfilePhoto);
  const savingPhoto = useAppSelector(selectProfileSaving);

  const savedName = user?.displayName ?? '';
  const [name, setName] = useState(savedName);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const dirty = name.trim() !== savedName.trim();

  const displayName = capitalizeWords(savedName) || t.profile.yourName;
  const initial = (savedName || user?.email || '?').trim().charAt(0).toUpperCase();
  const memberSince = user?.createdAt ? formatMonth(user.createdAt.slice(0, 7)) : null;

  async function saveName() {
    const next = name.trim();
    if (!next) {
      setNameError(t.profile.enterName);
      return;
    }
    setNameError(undefined);
    setSavingName(true);
    try {
      await dispatch(updateDisplayName(next)).unwrap();
      // Lesson 32: the new name is already on screen; a toast confirms without demanding a tap.
      toast.show({ title: t.profile.nameUpdated, detail: t.profile.nameEverywhere(capitalizeWords(next)) });
    } catch (error) {
      void dialog.alert(t.profile.couldNotName, String(error), { tone: 'danger' });
    } finally {
      setSavingName(false);
    }
  }

  /** Pick (or take) a photo and save it; the live snapshot then updates every avatar. */
  async function choosePhoto(source: PhotoSource) {
    try {
      const result = await pickProfilePhoto(source);
      if (result.status === 'denied') {
        void dialog.alert(t.profile.cameraOffTitle, t.profile.cameraOffMessage, {
          tone: 'warning',
        });
        return;
      }
      if (result.status === 'cancelled') return;
      await dispatch(saveProfilePhoto(result.base64)).unwrap();
    } catch (error) {
      void dialog.alert(t.profile.couldNotPhoto, String(error), { tone: 'danger' });
    }
  }

  async function removePhoto() {
    const confirmed = await dialog.confirm({
      title: t.profile.removeTitle,
      message: t.profile.removeMessage,
      icon: 'trash-outline',
      confirmLabel: t.profile.remove,
      cancelLabel: t.profile.keep,
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await dispatch(saveProfilePhoto(null)).unwrap();
    } catch (error) {
      void dialog.alert(t.profile.couldNotRemove, String(error), { tone: 'danger' });
    }
  }

  /** One sheet for the three photo actions; "Remove" only when there is a photo to remove. */
  async function editPhoto() {
    // Each action carries an id: the label is display text and changes with the language (lesson 35).
    const actions = [
      { id: 'library', label: t.profile.gallery, variant: 'primary' as const },
      { id: 'camera', label: t.profile.camera, variant: 'secondary' as const },
      ...(photo ? [{ id: 'remove', label: t.profile.removePhoto, variant: 'danger' as const }] : []),
      { id: 'cancel', label: t.common.cancel, variant: 'ghost' as const },
    ];
    const index = await dialog.show({
      title: t.profile.pictureTitle,
      message: t.profile.pictureMessage,
      icon: 'camera-outline',
      actions,
    });
    const picked = actions[index]?.id;
    if (picked === 'library') await choosePhoto('library');
    else if (picked === 'camera') await choosePhoto('camera');
    else if (picked === 'remove') await removePhoto();
  }

  // Lesson 30: the invite lookup lists VERIFIED emails only, so an unverified account cannot be
  // added to a household. Firebase sends the link; tapping it tells Firebase, not the app, which
  // is why there is an "I've verified" choice that re-reads the account.
  async function verifyEmail() {
    const actions = [
      { id: 'send', label: t.profile.sendLink, variant: 'primary' as const },
      { id: 'check', label: t.profile.verified, variant: 'secondary' as const },
      { id: 'cancel', label: t.common.cancel, variant: 'ghost' as const },
    ];
    const index = await dialog.show({
      title: t.profile.verifyTitle,
      message: t.profile.verifyMessage(user?.email ?? t.profile.yourEmail),
      icon: 'mail-unread-outline',
      actions,
    });
    const picked = actions[index]?.id;
    if (!picked || picked === 'cancel') return;
    setVerifying(true);
    try {
      if (picked === 'send') {
        await dispatch(resendVerification()).unwrap();
        void dialog.alert(t.auth.inboxTitle, t.profile.linkSent, {
          icon: 'mail-open-outline',
        });
      } else {
        const fresh = await dispatch(refreshVerification()).unwrap();
        if (fresh.emailVerified) {
          void dialog.alert(t.profile.verifiedTitle, t.profile.verifiedMessage, { tone: 'success' });
        } else {
          void dialog.alert(t.profile.notYet, t.profile.notYetMessage, {
            tone: 'warning',
          });
        }
      }
    } catch (error) {
      void dialog.alert(t.profile.couldNotDo, String(error), { tone: 'danger' });
    } finally {
      setVerifying(false);
    }
  }

  async function resetPassword() {
    const email = user?.email;
    if (!email) return;
    const confirmed = await dialog.confirm({
      title: t.profile.changeTitle,
      message: t.auth.resetMessage(email),
      icon: 'key-outline',
      confirmLabel: t.auth.yesSend,
      cancelLabel: t.auth.no,
    });
    if (!confirmed) return;
    try {
      await dispatch(requestPasswordReset(email)).unwrap();
      void dialog.alert(t.auth.inboxTitle, t.profile.resetSentTo(email), { icon: 'mail-open-outline' });
    } catch (error) {
      void dialog.alert(t.auth.couldNotSend, String(error), { tone: 'danger' });
    }
  }

  async function signOut() {
    const confirmed = await dialog.confirm({
      title: t.profile.signOutTitle,
      message: t.profile.signOutMessage,
      icon: 'log-out-outline',
      confirmLabel: t.profile.signOut,
      cancelLabel: t.profile.stay,
      destructive: true,
    });
    if (confirmed) dispatch(signOutUser());
  }

  return (
    <Screen scroll edges={['bottom']}>
      {/* ----- identity: the Home balance card's recipe (hero green, two rings) ----- */}
      <View style={styles.identity}>
        <View
          style={styles.rings}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.ringOuter} />
          <View style={styles.ringInner} />
        </View>
        <Pressable
          onPress={editPhoto}
          disabled={savingPhoto}
          style={({ pressed }) => pressed && styles.avatarPressed}
          accessibilityRole="button"
          accessibilityLabel={photo ? t.profile.changePhoto : t.profile.addPhoto}
        >
          <ProfileAvatar initial={initial} size={84} style={styles.avatar} />
          {savingPhoto ? (
            <View style={styles.avatarBusy}>
              <ActivityIndicator color={colors.white} />
            </View>
          ) : null}
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={15} color={colors.hero} />
          </View>
        </Pressable>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        <Text style={styles.email} numberOfLines={1}>
          {user?.email}
        </Text>
        {memberSince ? (
          <View style={styles.sincePill}>
            <Ionicons name="calendar-outline" size={12} color={colors.white} />
            <Text style={styles.sinceText}>{t.profile.memberSince(memberSince)}</Text>
          </View>
        ) : null}
      </View>

      {/* ----- rename ----- */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{t.profile.yourName}</Text>
        <Text style={styles.cardHint}>{t.profile.nameHint}</Text>
        <TextField
          labelIcon="person-outline"
          label={t.profile.displayName}
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={MAX_NAME}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => (dirty ? void saveName() : undefined)}
        />
        {/* Only once there is something to save: a disabled button just looked broken. */}
        {dirty || savingName ? (
          <Button
            title={t.profile.saveName}
            size="sm"
            icon="checkmark"
            iconPosition="left"
            onPress={saveName}
            loading={savingName}
            style={styles.saveName}
          />
        ) : null}
      </View>

      {/* ----- snapshot: the Home tile recipe, four tints ----- */}
      <Text style={styles.sectionLabel}>{t.profile.soFar}</Text>
      <View style={styles.grid}>
        <StatTile label={t.profile.transactions} value={String(stats.transactions)} tint="mint" />
        <StatTile label={t.profile.accounts} value={String(stats.accounts)} tint="lavender" />
      </View>
      <View style={[styles.grid, styles.gridLast]}>
        <StatTile label={t.profile.activeGoals} value={String(stats.activeGoals)} tint="sand" />
        <StatTile
          label={t.profile.trackingSince}
          value={stats.trackingSince ? formatMonth(stats.trackingSince) : '—'}
          tint="peach"
        />
      </View>

      {/* ----- ledger and security: Settings' row recipe ----- */}
      <View style={[styles.card, styles.listCard]}>
        <Row
          icon="home-outline"
          tint="sand"
          title={t.profile.ledger}
          subtitle={scope && !scope.own ? t.profile.viewing(scope.label) : t.profile.ownLedger}
          onPress={() => navigation.navigate('Household')}
          first
        />
        {user && !user.emailVerified ? (
          <Row
            icon="mail-unread-outline"
            tint="sand"
            title={t.profile.verifyTitle}
            subtitle={t.profile.verifyHint}
            onPress={verifyEmail}
            busy={verifying}
          />
        ) : null}
        <Row
          icon="key-outline"
          tint="lavender"
          title={t.profile.changePassword}
          subtitle={t.profile.changePasswordHint}
          onPress={resetPassword}
        />
        <Row
          icon="log-out-outline"
          tint="peach"
          title={t.profile.signOut}
          subtitle={t.profile.seeYou}
          onPress={signOut}
          busy={signingOut}
          danger
        />
        {/* Lesson 31: Play's User Data policy wants deletion reachable in the app; the screen does the explaining. */}
        <Row
          icon="trash-outline"
          tint="peach"
          title={t.profile.deleteAccount}
          subtitle={t.profile.deleteHint}
          onPress={() => navigation.navigate('DeleteAccount')}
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
  identity: {
    alignItems: 'center',
    backgroundColor: colors.hero,
    borderRadius: radius.hero,
    paddingTop: 22,
    paddingBottom: 20,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
    marginBottom: layout.block,
    overflow: 'hidden',
  },
  // Two concentric decorative rings, as on Home's balance card.
  rings: { position: 'absolute', top: 40, right: 50, width: 0, height: 0 },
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
  avatar: { borderWidth: 3, borderColor: colors.whiteSoft },
  avatarPressed: { opacity: 0.85 },
  avatarBusy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.full,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A mint camera disc on the avatar's corner says "tap to change".
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    borderWidth: 2.5,
    borderColor: colors.hero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...type.name, fontSize: 22, color: colors.white, marginTop: 12 },
  email: { ...type.caption, color: colors.onPrimaryMuted, marginTop: 2 },
  sincePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
  },
  sinceText: { fontSize: 12, fontWeight: '700', color: colors.white },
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
