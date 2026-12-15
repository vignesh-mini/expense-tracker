import Ionicons from '@expo/vector-icons/Ionicons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/theme';

/**
 * A strip above the navigator while the device is offline (lesson 23).
 * expo-network's hook subscribes to connectivity changes and cleans up on
 * unmount; both fields are optional in its type, so only an explicit `false`
 * counts as offline (unknown is treated as online rather than crying wolf).
 */
export function ConnectivityBanner() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const insets = useSafeAreaInsets();
  const offline = isConnected === false || isInternetReachable === false;
  if (!offline) return null;

  return (
    <View style={[styles.banner, { paddingTop: insets.top + spacing.xs }]} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
      <Text style={styles.text}>Offline · what you add now syncs when you are back</Text>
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
    backgroundColor: colors.warningSoft,
  },
  text: { fontSize: 12.5, color: colors.warning, fontWeight: '700' },
});
