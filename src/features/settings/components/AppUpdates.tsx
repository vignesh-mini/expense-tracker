import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { checkAndDownloadUpdate, restartIntoUpdate, runningUpdate } from '@/services/updates';
import { colors, spacing, type, typography } from '@/theme';
import { formatDate } from '@/utils/format';

/**
 * The footer line under Settings that says which JavaScript is running and
 * offers "Check for updates" (lesson 34). Launch already checks on its own;
 * this is for "I was told a fix is out, do I have it?".
 *
 * Downloading is silent; RESTARTING asks first, because a reload drops
 * whatever the user has open. "Up to date" is a toast (nothing to decide);
 * "restart now?" is a dialog (a decision), per the lesson 32 recipe.
 */
export function AppUpdates() {
  const dialog = useDialog();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const running = runningUpdate();

  // Expo Go and dev builds load JS from the dev server; updates only exist in installed builds.
  if (!running.enabled) {
    return <Text style={styles.line}>Over-the-air updates work in installed builds</Text>;
  }

  async function onCheck() {
    setChecking(true);
    try {
      const result = await checkAndDownloadUpdate();
      if (result === 'up-to-date') {
        toast.show({ title: 'You have the latest version', icon: 'checkmark-circle-outline' });
      } else if (result === 'downloaded') {
        const restart = await dialog.confirm({
          title: 'Update ready',
          message: 'Restart the app now to use it? It will also start on its own next time you open the app.',
          confirmLabel: 'Restart',
          icon: 'refresh-outline',
        });
        if (restart) await restartIntoUpdate();
      }
    } catch (error) {
      void dialog.alert('Could not check for updates', String(error), { tone: 'danger' });
    } finally {
      setChecking(false);
    }
  }

  const which = running.shortId
    ? `Update ${running.shortId}${running.createdAt ? ` · ${formatDate(running.createdAt.slice(0, 10))}` : ''}`
    : 'Built-in version';

  return (
    <View style={styles.box}>
      <Text style={styles.line}>
        {which}
        {running.channel ? ` · ${running.channel}` : ''}
      </Text>
      <Pressable
        onPress={onCheck}
        disabled={checking}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityState={{ busy: checking }}
      >
        <Text style={styles.link}>{checking ? 'Checking…' : 'Check for updates'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  line: { fontSize: typography.small, color: colors.textMuted, textAlign: 'center', marginTop: spacing.xs },
  link: { ...type.link, color: colors.primaryLight },
});
