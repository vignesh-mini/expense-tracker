import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectGoalsLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, typography } from '@/theme';
import { todayISO } from '@/utils/format';
import { GoalProgressRow } from '../components/GoalProgressRow';
import { selectGoalSummaries } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Goals'>;

/** Every goal with its progress; reached or closed ones sink to the bottom. */
export function GoalsScreen({ navigation }: Props) {
  const summaries = useAppSelector((state) => selectGoalSummaries(state, todayISO()));
  const open = summaries.filter((summary) => !summary.done);
  const done = summaries.filter((summary) => summary.done);
  const edit = (goalId: string) => navigation.navigate('AddEditGoal', { goalId });

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
  const loading = useAppSelector(selectGoalsLoading);
  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        Give savings a purpose. Tap Add money (or tag any savings or investment entry) and the bar moves; add a date and
        the app tells you how much a month gets you there.
      </Text>

      {summaries.length === 0 ? (
        <EmptyState
          icon="flag-outline"
          title="No goals yet"
          message="An emergency fund, a trip, a bike: pick one and a date."
        />
      ) : (
        <>
          {open.map((summary) => (
            <View key={summary.goal.id} style={styles.card}>
              <GoalProgressRow summary={summary} onPress={() => edit(summary.goal.id)} />
              {/* The shortcut: a savings entry already tagged with this goal. */}
              <Button
                title="Add money"
                size="sm"
                variant="secondary"
                icon="add"
                iconPosition="left"
                onPress={() => navigation.navigate('AddEditExpense', { goalId: summary.goal.id })}
                style={styles.addMoney}
              />
            </View>
          ))}
          {done.length > 0 ? <Text style={styles.sectionTitle}>Reached or closed</Text> : null}
          {done.map((summary) => (
            <View key={summary.goal.id} style={styles.card}>
              <GoalProgressRow summary={summary} dim onPress={() => edit(summary.goal.id)} />
            </View>
          ))}
        </>
      )}

      <Button title="Add goal" icon="add" onPress={() => navigation.navigate('AddEditGoal')} style={styles.add} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  card: {
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  add: { marginTop: spacing.sm },
  addMoney: { alignSelf: 'flex-start', marginBottom: spacing.sm },
});
