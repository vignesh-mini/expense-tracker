import { Linking, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { colors, spacing } from '@/theme';
import { useT } from '@/i18n';

/**
 * Where the privacy policy lives (lesson 31). It is a page in this repo's
 * docs/ folder, published by GitHub Pages, because Google Play refuses a
 * listing without a public policy URL and the Data safety form links to it.
 * One constant, so the sign-up footer, Settings and the store listing agree.
 */
export const PRIVACY_POLICY_URL = 'https://vignesh-mini.github.io/expense-tracker/privacy-policy.html';

/** A quiet text link that opens the policy in the phone's browser. */
export function PrivacyLink({ label: override }: { label?: string }) {
  const t = useT();
  const label = override ?? t.auth.privacy;
  return (
    <Pressable
      onPress={() => Linking.openURL(PRIVACY_POLICY_URL).catch(() => undefined)}
      hitSlop={8}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={styles.link}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', marginTop: spacing.xs },
  text: { fontSize: 11.5, fontWeight: '700', color: colors.primaryLight, textDecorationLine: 'underline' },
});
