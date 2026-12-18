import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { selectAnyLiveError } from '@/app/loadingSelectors';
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
 */
export function ConnectivityBanner() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const insets = useSafeAreaInsets();
  const liveError = useAppSelector(selectAnyLiveError);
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
      <Text style={[styles.text, { color: ink }]}>
        {offline ? 'Offline · what you add now syncs when you are back' : `Could not load your data: ${liveError}`}
      </Text>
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
  text: { flexShrink: 1, fontSize: 12.5, fontWeight: '700' },
});
