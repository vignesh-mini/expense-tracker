import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, tints, type } from '@/theme';
import { formatCurrency, formatDate } from '@/utils/format';
import { selectPersonByKey } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'SplitPerson'>;

/**
 * One person's split history (lesson 38): what they owe now, every bill they
 * had a share in, every time they paid back. Tapping an entry opens it in the
 * ordinary form, where the split can be changed or removed; this screen
 * updates by itself, since it is all derived.
 */
export function SplitPersonScreen({ route, navigation }: Props) {
  const t = useT();
  const { personKey } = route.params;
  const person = useAppSelector((state) => selectPersonByKey(state, personKey));

  useLayoutEffect(() => {
    if (person) navigation.setOptions({ title: person.name });
  }, [navigation, person]);

  if (!person) {
    // Every entry with this name was deleted or edited away.
    return (
      <Screen scroll edges={['bottom']}>
        <EmptyState icon="people-outline" title={t.splits.emptyTitle} message={t.splits.emptyBody} />
      </Screen>
    );
  }

  const amount = formatCurrency(Math.abs(person.balance));
  const headline =
    person.balance > 0
      ? t.splits.personOwes(person.name, amount)
      : person.balance < 0
        ? t.splits.personOverpaid(person.name, amount)
        : t.splits.personSettled(person.name);

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.summary}>
        <Text style={[styles.headline, person.balance < 0 && styles.headlineOwe]}>{headline}</Text>
        <Text style={styles.detail}>
          {t.splits.personSummary(formatCurrency(person.shared), formatCurrency(person.paidBack))}
        </Text>
        {person.balance > 0 ? (
          <Button
            title={t.splits.settleUp}
            icon="checkmark-done-outline"
            iconPosition="left"
            onPress={() => navigation.navigate('SettleUp', { personKey })}
            style={styles.settle}
          />
        ) : null}
      </View>

      <Card title={t.splits.history}>
        {person.entries.map(({ transaction, change }, index) => (
          <ListRow
            key={`${transaction.id}-${index}`}
            icon={change > 0 ? 'receipt-outline' : 'arrow-down-circle-outline'}
            color={change > 0 ? colors.textMuted : tints.mint.text}
            tint={change > 0 ? colors.background : tints.mint.fill}
            title={change > 0 ? transaction.title : t.splits.paidYou(formatCurrency(-change))}
            caption={
              change > 0
                ? `${t.splits.theirShare(formatCurrency(change))} · ${formatDate(transaction.date)}`
                : formatDate(transaction.date)
            }
            value={formatCurrency(Math.abs(change))}
            valueTone={change > 0 ? 'default' : 'in'}
            first={index === 0}
            onPress={() => navigation.navigate('AddEditExpense', { expenseId: transaction.id })}
          />
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
    ...shadow.card,
  },
  headline: { ...type.cardTitle, color: tints.mint.text, fontSize: 18 },
  headlineOwe: { color: colors.danger },
  detail: { ...type.caption, color: colors.textMuted },
  settle: { marginTop: spacing.sm },
});
