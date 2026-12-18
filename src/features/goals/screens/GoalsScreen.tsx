import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectGoalsLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';
import { formatCurrencyShort, todayISO } from '@/utils/format';
import { describePace } from '../describe';
import type { GoalSummary } from '../math';
import { selectGoalSummaries } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'Goals'>;

/** Every goal with its progress, open ones in one card; reached or closed ones in a second at the bottom. */
export function GoalsScreen({ navigation }: Props) {
  const summaries = useAppSelector((state) => selectGoalSummaries(state, todayISO()));
  const loading = useAppSelector(selectGoalsLoading);
  const open = summaries.filter((summary) => !summary.done);
  const done = summaries.filter((summary) => summary.done);
  const edit = (goalId: string) => navigation.navigate('AddEditGoal', { goalId });
  // The shortcut: a savings entry already tagged with this goal.
  const addMoney = (goalId: string) => navigation.navigate('AddEditExpense', { goalId });
  const add = () => navigation.navigate('AddEditGoal');

  // One Add recipe (release audit M14): Add in the header, an inline button only when the list is empty.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title="Add"
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel="Add goal"
          onPress={() => navigation.navigate('AddEditGoal')}
        />
      ),
    });
  }, [navigation]);

  // First load (lesson 26): the same layout in grey, so nothing jumps when the data lands.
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
        Give savings a purpose. Tap Add next to a goal (or tag any savings or investment entry with it) and the bar
        moves; add a date and the app tells you how much a month gets you there.
      </Text>

      {summaries.length === 0 ? (
        <>
          <EmptyState
            icon="flag-outline"
            title="No goals yet"
            message="An emergency fund, a trip, a bike: pick one and a date."
          />
          <Button title="Add goal" icon="add" iconPosition="left" size="sm" onPress={add} style={styles.emptyAdd} />
        </>
      ) : (
        // One white card per group, rows divided by hairlines (audit M15).
        <>
          {open.length > 0 ? (
            <Card title="Saving for">
              {open.map((summary, index) => (
                <GoalRow
                  key={summary.goal.id}
                  summary={summary}
                  first={index === 0}
                  onPress={() => edit(summary.goal.id)}
                  onAddMoney={() => addMoney(summary.goal.id)}
                />
              ))}
            </Card>
          ) : null}
          {done.length > 0 ? (
            <Card title="Reached or closed">
              {done.map((summary, index) => (
                <GoalRow
                  key={summary.goal.id}
                  summary={summary}
                  first={index === 0}
                  dim
                  onPress={() => edit(summary.goal.id)}
                />
              ))}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

/** Icon, name, "saved of target · pace", a progress bar; an open goal carries its Add money chip on the right. */
function GoalRow({
  summary,
  first,
  dim,
  onPress,
  onAddMoney,
}: {
  summary: GoalSummary;
  first: boolean;
  dim?: boolean;
  onPress: () => void;
  onAddMoney?: () => void;
}) {
  const { goal } = summary;
  return (
    <ListRow
      icon={goal.icon}
      color={goal.color}
      title={goal.title}
      caption={`${formatCurrencyShort(summary.saved)} of ${formatCurrencyShort(goal.targetAmount)} · ${summary.percent}% · ${describePace(summary)}`}
      // The pace line ("₹5,000/month to reach it by 12 Jun 2027") earns a second line.
      captionLines={2}
      progress={{ percent: summary.percent, color: goal.color }}
      right={
        onAddMoney ? (
          <Button
            title="Add"
            icon="add"
            iconPosition="left"
            size="xs"
            variant="secondary"
            accessibilityLabel={`Add money to ${goal.title}`}
            onPress={onAddMoney}
          />
        ) : undefined
      }
      first={first}
      dim={dim}
      onPress={onPress}
      accessibilityLabel={`${goal.title}, ${summary.percent} percent`}
    />
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  emptyAdd: { alignSelf: 'center' },
});
