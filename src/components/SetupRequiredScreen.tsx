import { ScrollView, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@/theme';

/**
 * Rendered instead of the app when `.env` has no Firebase values yet, so the
 * project runs on day one and tells you exactly what to do next.
 */
export function SetupRequiredScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Firebase setup needed</Text>
        <Text style={styles.body}>
          The app started, but no Firebase configuration was found. Follow docs/05-firebase-setup.md, then:
        </Text>
        <Text style={styles.step}>1. Copy .env.example to .env</Text>
        <Text style={styles.step}>2. Paste the values from your Firebase web app config</Text>
        <Text style={styles.step}>3. Restart with: npm run start:clear</Text>
        <Text style={styles.hint}>
          EXPO_PUBLIC_* variables are inlined at bundle time, so a restart with --clear is required after editing .env.
        </Text>
        <Text style={styles.hint}>
          EAS build (lesson 28): the same values must be pushed once with `eas env:push --environment preview
          --environment production --path .env`, because .env never leaves your machine.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: typography.title, fontWeight: '700', color: colors.text },
  body: { fontSize: typography.body, color: colors.text, lineHeight: 24 },
  step: {
    fontSize: typography.body,
    color: colors.text,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: { fontSize: typography.small, color: colors.textMuted, lineHeight: 20 },
});
