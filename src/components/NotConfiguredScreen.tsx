import { StyleSheet, View } from 'react-native';
import { EmptyState } from '@/components/EmptyState';
import { colors, spacing } from '@/theme';

/**
 * Shown instead of the app when the Firebase config is missing (lesson 28).
 *
 * Why a screen and not a crash: the EXPO_PUBLIC_* values are inlined at bundle
 * time, so a release build made without them has `undefined` everywhere the
 * config should be. Without this guard the first Firebase call rejects inside
 * an effect, nobody catches it, and the app sits on "Checking your session..."
 * forever, which is a miserable thing to debug on a phone. A screen that names
 * the fix turns a mystery into a one-line instruction.
 */
export function NotConfiguredScreen() {
  return (
    <View style={styles.wrapper}>
      <EmptyState
        icon="construct-outline"
        title="Firebase is not configured"
        message={
          'This build has no Firebase keys.\n\n' +
          'Developing: copy .env.example to .env, fill it in and run `npm run start:clear`.\n\n' +
          'EAS build: push the same values with `eas env:push --environment <profile> --path .env` and build again.'
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
});
