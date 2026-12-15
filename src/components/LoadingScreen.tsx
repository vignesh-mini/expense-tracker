import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing, typography } from '@/theme';

/** Shown while Firebase tells us whether a user session already exists. */
export function LoadingScreen({ message = 'Loading...' }: { message?: string }) {
  return (
    <View style={styles.wrapper}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  text: { color: colors.textMuted, fontSize: typography.body },
});
