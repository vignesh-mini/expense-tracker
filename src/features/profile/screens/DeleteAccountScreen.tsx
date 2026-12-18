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
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const user = useAppSelector(selectAuthUser);
  const household = useAppSelector(selectHousehold);
  const memberships = useAppSelector(selectMemberships);
  const deleting = useAppSelector(selectAuthDeleting);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const email = user?.email ?? 'this account';
  const members = household.members.length;
  const shared = memberships.length;

  async function onDelete() {
    if (!password) {
      setPasswordError('Enter your password to confirm');
      return;
    }
    setPasswordError(undefined);
    const confirmed = await dialog.confirm({
      title: 'Delete your account?',
      message: `Everything Kanaku Vazhaku holds for ${email} is erased now. There is no undo.`,
      tone: 'danger',
      icon: 'trash-outline',
      confirmLabel: 'Delete everything',
      cancelLabel: 'Keep my account',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteAccount(password)).unwrap();
      // By now the auth listener has signed the app out and this screen is gone; the dialog
      // lives above the navigator (App.tsx), so a last word still shows.
      void dialog.alert('Your account is deleted.', 'Thank you for keeping your kanaku with us.', { tone: 'success' });
    } catch (error) {
      void dialog.alert(
        'Could not delete your account',
        `${String(error)}\n\nIt is safe to try again: the deletion carries on from where it stopped.`,
        { tone: 'danger' },
      );
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        This removes your sign-in and everything the app holds for {email}. Read what goes and what stays, then confirm
        with your password.
      </Text>

      <Card title="What is deleted" tone="danger">
        <Bullet icon="person-remove-outline" tint="peach" text={`Your sign-in (${email}), your name and your photo`} />
        <Bullet icon="receipt-outline" tint="peach" text="Every transaction, account, recurring rule, loan and goal" />
        <Bullet icon="pie-chart-outline" tint="peach" text="Your monthly budget and custom categories" />
        <Bullet
          icon="people-outline"
          tint="peach"
          text={
            members > 0
              ? `Your household: ${members} ${members === 1 ? 'member loses' : 'members lose'} access to your ledger`
              : 'Your household, if you ever shared your ledger'
          }
        />
        {shared > 0 ? (
          <Bullet
            icon="exit-outline"
            tint="peach"
            text={`You leave the ${shared} ${shared === 1 ? 'ledger' : 'ledgers'} shared with you`}
          />
        ) : null}
      </Card>

      <Card title="What stays">
        <Bullet
          icon="cloud-download-outline"
          tint="mint"
          text="Backup and CSV files you exported: they are on your phone"
        />
        <Bullet
          icon="home-outline"
          tint="mint"
          text="Ledgers other people own, including the entries you added there"
        />
      </Card>

      <View style={styles.warning}>
        <Ionicons name="alert-circle" size={20} color={tints.peach.text} />
        <Text style={styles.warningText}>
          This cannot be undone. If you might want your records back one day, export a backup first.
        </Text>
      </View>
      <Button
        title="Back up first"
        size="sm"
        variant="ghost"
        icon="cloud-upload-outline"
        iconPosition="left"
        onPress={() => navigation.navigate('Backup')}
        style={styles.backupFirst}
      />

      <PasswordField
        label="Your password"
        labelIcon="lock-closed-outline"
        placeholder="Confirm with your password"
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
        title="Delete my account"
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
