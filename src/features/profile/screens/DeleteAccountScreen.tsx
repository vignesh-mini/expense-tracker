import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { PasswordField } from '@/components/PasswordField';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { deleteAccount, selectAuthDeleting, selectAuthUser } from '@/features/auth/authSlice';
import { selectHousehold, selectMemberships } from '@/features/household/householdSlice';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, typography, type TintName } from '@/theme';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'DeleteAccount'>;
type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Delete account (lesson 31). Google Play's "User Data" policy: an app with
 * sign-up must let people delete the account from inside the app. The screen
 * is deliberately plain reading before it is a form: what goes, what stays,
 * that it cannot be undone, then the password (Firebase insists on a recent
 * sign-in before `deleteUser`, and typing it again is also the clearest "are
 * you sure"). The work itself is the `deleteAccount` thunk; the screen only
 * confirms, shows the busy state and reports.
 */
export function DeleteAccountScreen({ navigation }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const user = useAppSelector(selectAuthUser);
  const household = useAppSelector(selectHousehold);
  const memberships = useAppSelector(selectMemberships);
  const deleting = useAppSelector(selectAuthDeleting);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const email = user?.email ?? t.deleteAccount.thisAccount;
  const members = household.members.length;
  const shared = memberships.length;

  async function onDelete() {
    if (!password) {
      setPasswordError(t.deleteAccount.enterPassword);
      return;
    }
    setPasswordError(undefined);
    const confirmed = await dialog.confirm({
      title: t.deleteAccount.confirmTitle,
      message: t.deleteAccount.confirmMessage(email),
      tone: 'danger',
      icon: 'trash-outline',
      confirmLabel: t.deleteAccount.deleteEverything,
      cancelLabel: t.deleteAccount.keepAccount,
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteAccount(password)).unwrap();
      // By now the auth listener has signed the app out and this screen is gone; the dialog
      // lives above the navigator (App.tsx), so a last word still shows.
      void dialog.alert(t.deleteAccount.doneTitle, t.deleteAccount.doneMessage, { tone: 'success' });
    } catch (error) {
      void dialog.alert(t.deleteAccount.failedTitle, t.deleteAccount.failedMessage(String(error)), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>{t.deleteAccount.intro(email)}</Text>

      <Card title={t.deleteAccount.deleted} tone="danger">
        <Bullet icon="person-remove-outline" tint="peach" text={t.deleteAccount.signIn(email)} />
        <Bullet icon="receipt-outline" tint="peach" text={t.deleteAccount.records} />
        <Bullet icon="pie-chart-outline" tint="peach" text={t.deleteAccount.budget} />
        <Bullet icon="people-outline" tint="peach" text={t.deleteAccount.household(members)} />
        {shared > 0 ? <Bullet icon="exit-outline" tint="peach" text={t.deleteAccount.leave(shared)} /> : null}
      </Card>

      <Card title={t.deleteAccount.stays}>
        <Bullet icon="cloud-download-outline" tint="mint" text={t.deleteAccount.files} />
        <Bullet icon="home-outline" tint="mint" text={t.deleteAccount.others} />
      </Card>

      <View style={styles.warning}>
        <Ionicons name="alert-circle" size={20} color={tints.peach.text} />
        <Text style={styles.warningText}>{t.deleteAccount.warning}</Text>
      </View>
      <Button
        title={t.deleteAccount.backupFirst}
        size="sm"
        variant="ghost"
        icon="cloud-upload-outline"
        iconPosition="left"
        onPress={() => navigation.navigate('Backup')}
        style={styles.backupFirst}
      />

      <PasswordField
        label={t.deleteAccount.yourPassword}
        labelIcon="lock-closed-outline"
        placeholder={t.deleteAccount.confirmPlaceholder}
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          if (passwordError) setPasswordError(undefined);
        }}
        error={passwordError}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={() => void onDelete()}
        editable={!deleting}
      />
      <Button
        title={t.deleteAccount.deleteMine}
        variant="danger"
        icon="trash-outline"
        onPress={onDelete}
        loading={deleting}
        disabled={!password}
      />
    </Screen>
  );
}

/** One line of the "what goes / what stays" lists: a small tinted chip and the sentence. */
function Bullet({ icon, tint, text }: { icon: IoniconName; tint: TintName; text: string }) {
  return (
    <View style={styles.bullet}>
      <IconTile icon={icon} color={tints[tint].text} tint={tints[tint].fill} size={30} iconSize={16} />
      <Text style={styles.bulletText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  bullet: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, paddingVertical: 5 },
  bulletText: { flex: 1, fontSize: 13.5, lineHeight: 19, fontWeight: '600', color: colors.text },
  // The peach pair (fill + its dark text), the app's "spent / careful" colour, never a bare red box.
  warning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: tints.peach.fill,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  warningText: { flex: 1, fontSize: typography.small, lineHeight: 18, fontWeight: '700', color: tints.peach.text },
  backupFirst: { alignSelf: 'flex-start', marginBottom: spacing.lg },
});
