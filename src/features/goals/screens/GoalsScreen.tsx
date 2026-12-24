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
import { formatCurrency, formatCurrencyShort, todayISO } from '@/utils/format';
import { describePace } from '../describe';
import type { GoalSummary } from '../math';
import { selectFundsPlan, selectGoalSummaries } from '../selectors';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Goals'>;

/** Every goal with its progress, open ones in one card; reached or closed ones in a second at the bottom. */
export function GoalsScreen({ navigation }: Props) {
  const t = useT();
  const summaries = useAppSelector((state) => selectGoalSummaries(state, todayISO()));
  // Lesson 44: yearly expenses get their own card, with what they need this month together.
  const plan = useAppSelector((state) => selectFundsPlan(state, todayISO()));
  const loading = useAppSelector(selectGoalsLoading);
  const open = summaries.filter((summary) => !summary.done && !summary.repeating);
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
          title={t.common.add}
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel={t.goalsScreen.addGoal}
          onPress={() => navigation.navigate('AddEditGoal')}
        />
      ),
    });
  }, [navigation, t]);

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
      <Text style={styles.intro}>{t.goalsScreen.intro}</Text>

      {summaries.length === 0 ? (
        <>
          <EmptyState icon="flag-outline" title={t.goalsScreen.emptyTitle} message={t.goalsScreen.emptyMessage} />
          <Button
            title={t.goalsScreen.addGoal}
            icon="add"
            iconPosition="left"
            size="sm"
            onPress={add}
            style={styles.emptyAdd}
          />
        </>
      ) : (
        // One white card per group, rows divided by hairlines (audit M15).
        <>
          {plan.funds.length > 0 ? (
            <Card title={t.goalsScreen.yearly} tone="warning">
              <Text style={styles.plan}>
                {plan.stillThisMonth > 0
                  ? t.goalsScreen.plan(formatCurrency(plan.perMonth), formatCurrency(plan.stillThisMonth))
                  : t.goalsScreen.planDone(formatCurrency(plan.perMonth))}
              </Text>
              {plan.funds.map((summary, index) => (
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
          {open.length > 0 ? (
            <Card title={t.goalsScreen.savingFor}>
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
            <Card title={t.goalsScreen.reachedOrClosed}>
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
  const t = useT();
  const { goal } = summary;
  return (
    <ListRow
      icon={goal.icon}
      color={goal.color}
      title={goal.title}
      caption={`${t.goals.of(formatCurrencyShort(summary.saved), formatCurrencyShort(goal.targetAmount))} · ${summary.percent}% · ${describePace(summary)}`}
      // The pace line ("₹5,000/month to reach it by 12 Jun 2027") earns a second line.
      captionLines={2}
      progress={{ percent: summary.percent, color: goal.color }}
      right={
        onAddMoney ? (
          <Button
            title={t.common.add}
            icon="add"
            iconPosition="left"
            size="xs"
            variant="secondary"
            accessibilityLabel={t.goalsScreen.addMoneyTo(goal.title)}
            onPress={onAddMoney}
          />
        ) : undefined
      }
      first={first}
      dim={dim}
      onPress={onPress}
      accessibilityLabel={t.goals.percentSaved(goal.title, summary.percent)}
    />
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  emptyAdd: { alignSelf: 'center' },
  plan: { fontSize: typography.small, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
});
