import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppDispatch } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { Text } from '@/components/Text';
import { signOutUser } from '@/features/auth/authSlice';
import { useT } from '@/i18n';
import { unlockWithDevice } from '@/services/biometrics';
import { colors, radius, spacing, type } from '@/theme';
import { appUnlocked } from '../appLockSlice';

/**
 * The cover over a locked app (lesson 36). It sits ON TOP of the navigator
 * instead of replacing it, so unlocking puts the user back exactly where they
 * were: the half-typed expense, the scrolled list, the open screen.
 *
 * It opens the phone's prompt by itself once, when it appears; after a cancel
 * the Unlock button opens it again. "Sign out instead" is the way out for a
 * phone whose fingerprint reader broke: the password still gets the user in.
 */
export function LockScreen() {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const t = useT();
  const [failed, setFailed] = useState(false);

  const unlock = async () => {
    setFailed(false);
    const result = await unlockWithDevice(t.appLock.unlockPrompt, t.common.cancel);
    if (result === 'unlocked') dispatch(appUnlocked());
    else if (result === 'failed') setFailed(true);
  };

  // Ask once on appearing, so a returning user just touches the sensor. Not again on its own:
  // a prompt that reopens after every cancel would trap the user.
  useEffect(() => {
    let cancelled = false;
    void unlockWithDevice(t.appLock.unlockPrompt, t.common.cancel).then((result) => {
      if (cancelled) return;
      if (result === 'unlocked') dispatch(appUnlocked());
      else if (result === 'failed') setFailed(true);
    });
    return () => {
      cancelled = true;
    };
    // Once per lock: the words are read when it opens, like a dialog's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signOut = async () => {
    const confirmed = await dialog.confirm({
      title: t.settings.signOutTitle,
      message: t.settings.signOutMessage,
      icon: 'log-out-outline',
      confirmLabel: t.settings.signOut,
      destructive: true,
    });
    // Signing out unmounts this cover (no user, nothing to lock); the password is needed to return.
    if (confirmed) dispatch(signOutUser());
  };

  return (
    <Gradient tone="hero" style={StyleSheet.absoluteFill}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.body}>
          <View style={styles.iconRing}>
            <Ionicons name="lock-closed" size={34} color={colors.white} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {t.appLock.lockedTitle}
          </Text>
          <Text style={styles.message}>{t.appLock.lockedBody}</Text>
          <Button
            title={t.appLock.unlock}
            onPress={unlock}
            variant="secondary"
            icon="finger-print-outline"
            style={styles.unlock}
          />
          {failed ? (
            <Text style={styles.failed} accessibilityLiveRegion="polite">
              {t.appLock.failed}
            </Text>
          ) : null}
        </View>
        <Pressable onPress={signOut} hitSlop={12} accessibilityRole="button" style={styles.signOut}>
          <Text style={styles.signOutText}>{t.appLock.signOut}</Text>
        </Pressable>
      </SafeAreaView>
    </Gradient>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingHorizontal: spacing.lg },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  iconRing: {
    width: 84,
    height: 84,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  // White text only on the hero (lesson 27 rule): this whole cover IS the hero surface.
  title: { ...type.screenTitle, color: colors.white, textAlign: 'center' },
  message: { ...type.emptyBody, color: colors.onPrimaryMuted, textAlign: 'center', maxWidth: 300 },
  unlock: { alignSelf: 'stretch', marginTop: spacing.md },
  failed: { ...type.caption, color: colors.onPrimaryMuted, textAlign: 'center' },
  signOut: { alignSelf: 'center', paddingVertical: spacing.md, minHeight: 44, justifyContent: 'center' },
  signOutText: { ...type.link, color: colors.onPrimaryMuted },
});
