import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { Text } from '@/components/Text';
import { colors, radius, spacing, type } from '@/theme';
import { describeProgress, type GettingStartedKey, type GettingStartedStep } from '../gettingStarted';

interface GettingStartedCardProps {
  steps: GettingStartedStep[];
  /** opens the screen that completes the step */
  onStep: (key: GettingStartedKey) => void;
}

/**
 * The first-run checklist on Home (release audit, the first-time-user list):
 * three rows, each a door to the screen that completes it, with a tick once
 * the data exists. The card owns no state and keeps no flag: `gettingStarted.ts`
 * works the ticks out from the ledger, and Home stops rendering the card the
 * moment every step is done. A done row stays tappable (it is still the
 * quickest way to a second account or a budget tweak); it only goes quiet.
 */
export function GettingStartedCard({ steps, onStep }: GettingStartedCardProps) {
  return (
    <Card title="Getting started" style={styles.card}>
      <Text style={styles.progress}>{describeProgress(steps)}</Text>
      {steps.map((step, index) => (
        <Pressable
          key={step.key}
          onPress={() => onStep(step.key)}
          style={({ pressed }) => [styles.row, index > 0 && styles.rowDivider, pressed && styles.rowPressed]}
          accessibilityRole="button"
          accessibilityState={{ checked: step.done }}
          accessibilityLabel={`${step.title}${step.done ? ', done' : ''}`}
        >
          {/* The tick is the only state the row has: mint when done, a hollow ring until then. */}
          <View style={[styles.tick, step.done && styles.tickDone]}>
            {step.done ? <Ionicons name="checkmark" size={14} color={colors.primaryLight} /> : null}
          </View>
          <Text style={[styles.title, step.done && styles.titleDone]} numberOfLines={1}>
            {step.title}
          </Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 12, paddingBottom: 4 },
  // Sits in the header's bottom margin, right under the title.
  progress: { ...type.rowCaption, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowPressed: { backgroundColor: colors.pressed },
  tick: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickDone: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  title: { ...type.listTitle, flex: 1, color: colors.text },
  titleDone: { color: colors.textMuted },
});
