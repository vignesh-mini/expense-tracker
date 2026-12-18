import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { PrivacyLink } from '@/components/PrivacyLink';
import { colors, radius, tints, type TintName } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** What the app does, in three words: the same tint pairs Home uses for the same ideas. */
const FEATURES: readonly { icon: IoniconName; label: string; tint: TintName }[] = [
  { icon: 'stats-chart-outline', label: 'Track', tint: 'mint' },
  { icon: 'flag-outline', label: 'Goals', tint: 'lavender' },
  { icon: 'people-outline', label: 'Share', tint: 'peach' },
];

/**
 * The space under the auth card (lesson 27). It used to hold pager dots, which
 * promised swipeable pages that never existed. Now it answers the two questions
 * a first-time visitor has, as quietly as possible: what does this app do
 * (three small pills on one line) and is my money data safe (one muted line).
 *
 * The wrapper grows to fill whatever is left under the card and stacks its
 * content at the BOTTOM (`justifyContent: 'flex-end'`), so the pills and the
 * privacy line sit together at the foot of the screen. On a small phone there
 * is no space left over and they simply follow the card; the page scrolls.
 */
export function AuthFooter() {
  return (
    <View style={styles.wrapper}>
      <View style={styles.pills} accessible accessibilityLabel="Track spending, set goals, share with family">
        {FEATURES.map((feature) => (
          <View key={feature.label} style={[styles.pill, { backgroundColor: tints[feature.tint].fill }]}>
            <Ionicons name={feature.icon} size={13} color={tints[feature.tint].text} />
            <Text style={[styles.pillText, { color: tints[feature.tint].text }]}>{feature.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.privacy}>
        <Ionicons name="lock-closed-outline" size={12} color={colors.textMuted} />
        <Text style={styles.privacyText}>Synced securely · works offline</Text>
      </View>
      {/* Lesson 31: Play wants the policy reachable before sign-up, not only after. */}
      <PrivacyLink />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: 18 },
  pills: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.full,
  },
  pillText: { fontSize: 12, fontWeight: '700' },
  privacy: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
  },
  privacyText: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted },
});
