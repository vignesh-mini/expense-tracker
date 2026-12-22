import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { selectAnyLiveError } from '@/app/loadingSelectors';
import { selectPendingExpenseIds } from '@/features/expenses/expensesSlice';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

/**
 * A strip above the navigator while the device is offline (lesson 23).
 * expo-network's hook subscribes to connectivity changes and cleans up on
 * unmount; both fields are optional in its type, so only an explicit `false`
 * counts as offline (unknown is treated as online rather than crying wolf).
 *
 * Audit M1: the same strip, in the danger tone, when a live subscription has
 * FAILED (rules denied, a dead project). Without it every screen showed zeros
 * and "No transactions yet", which reads as an empty ledger, not a broken one.
 * Offline wins when both apply: being offline usually explains the failure.
 *
 * Audit H5, the wording. On React Native the Firebase JS SDK keeps its
 * Firestore cache in MEMORY only (the web build has IndexedDB, the native SDKs
 * have SQLite; this one has neither), so an offline write exists only inside
 * the running process. It reaches the server when the connection returns, but
 * if Android kills the app first the write is gone. "Syncs when you are back"
 * promised more than the SDK can keep, so the strip now says what is true:
 * keep the app open until you reconnect.
 */
export function ConnectivityBanner() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const insets = useSafeAreaInsets();
  const liveError = useAppSelector(selectAnyLiveError);
  // Audit H5: how many entries exist only on this phone right now (marked "Not synced" in lists).
  const pending = useAppSelector((state) => selectPendingExpenseIds(state).length);
  const offline = isConnected === false || isInternetReachable === false;
  if (!offline && !liveError) return null;

  // Two tones, one layout: the pale fill and its dark text, as every other status tint in the app.
  const ink = offline ? colors.warning : colors.danger;
  return (
    <View
      style={[
        styles.banner,
        offline ? styles.offlineBanner : styles.failedBanner,
        { paddingTop: insets.top + spacing.xs },
      ]}
      accessibilityRole="alert"
    >
      <Ionicons name={offline ? 'cloud-offline-outline' : 'alert-circle-outline'} size={16} color={ink} />
      <View style={styles.body}>
        {offline ? (
          <>
            <Text style={[styles.text, { color: ink }]}>You are offline</Text>
            <Text style={[styles.detail, { color: ink }]}>
              {pending > 0
                ? `${pending} ${pending === 1 ? 'entry is' : 'entries are'} not synced yet. Keep the app open until you reconnect.`
                : 'Changes are kept on this phone only while the app stays open; reconnect before closing it.'}
            </Text>
          </>
        ) : (
          <Text style={[styles.text, { color: ink }]}>{`Could not load your data: ${liveError}`}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  offlineBanner: { backgroundColor: colors.warningSoft },
  failedBanner: { backgroundColor: colors.dangerSoft },
  // flexShrink (not flex: 1) so a one-line message still sits centred next to its icon.
  body: { flexShrink: 1 },
  text: { fontSize: 12.5, fontWeight: '700' },
  detail: { fontSize: 12, fontWeight: '600', marginTop: 1 },
});
