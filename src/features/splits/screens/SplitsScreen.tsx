import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useT } from '@/i18n';
import type { RootStackParamList } from '@/navigation/types';
import { radius, spacing, tints, type } from '@/theme';
import { formatCurrency, formatDate } from '@/utils/format';
import { selectPersonBalances, selectTotalOwedToYou } from '../selectors';
import type { PersonBalance } from '../split';

type Props = NativeStackScreenProps<RootStackParamList, 'Splits'>;

/**
 * Everyone you have split a bill with (lesson 38): who still owes you on top,
 * settled people underneath (their history stays). Every number is derived by
 * `personBalances`; nothing on this screen is stored.
 *
 * Add (in the header, the lesson 32 recipe) opens the ordinary Add expense
 * form with the split card already open: a split bill IS an expense.
 */
export function SplitsScreen({ navigation }: Props) {
  const t = useT();
  const people = useAppSelector(selectPersonBalances);
  const owedToYou = useAppSelector(selectTotalOwedToYou);
  const loading = useAppSelector(selectExpensesLoading);

  const open = people.filter((person) => person.balance !== 0);
  const settled = people.filter((person) => person.balance === 0);
  const addSplit = () => navigation.navigate('AddEditExpense', { kind: 'expense', split: true });

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title={t.common.add}
          icon="add"
          iconPosition="left"
          size="xs"
          accessibilityLabel={t.splits.addSplit}
          onPress={() => navigation.navigate('AddEditExpense', { kind: 'expense', split: true })}
        />
      ),
    });
  }, [navigation, t]);

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  const openPerson = (person: PersonBalance) => navigation.navigate('SplitPerson', { personKey: person.key });

  return (
    <Screen scroll edges={['bottom']}>
      {people.length === 0 ? (
        <>
          <EmptyState icon="people-outline" title={t.splits.emptyTitle} message={t.splits.emptyBody} />
          <Button
            title={t.splits.addSplit}
            icon="add"
            iconPosition="left"
            size="sm"
            onPress={addSplit}
            style={styles.emptyAdd}
          />
        </>
      ) : (
        <>
          {owedToYou > 0 ? (
            <View style={styles.total}>
              <Text style={styles.totalText}>{t.splits.totalOwed(formatCurrency(owedToYou))}</Text>
            </View>
          ) : null}
          {open.length > 0 ? (
            <Card>
              {open.map((person, index) => (
                <PersonRow key={person.key} person={person} first={index === 0} onPress={() => openPerson(person)} />
              ))}
            </Card>
          ) : null}
          {settled.length > 0 ? (
            <Card title={t.splits.settled}>
              {settled.map((person, index) => (
                <PersonRow
                  key={person.key}
                  person={person}
                  first={index === 0}
                  dim
                  onPress={() => openPerson(person)}
                />
              ))}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function PersonRow({
  person,
  first,
  dim,
  onPress,
}: {
  person: PersonBalance;
  first: boolean;
  dim?: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const amount = formatCurrency(Math.abs(person.balance));
  // Words, not just colour: "owes you ₹900" or "you owe ₹50" (someone paid back too much).
  const status =
    person.balance > 0 ? t.splits.owesYou(amount) : person.balance < 0 ? t.splits.youOwe(amount) : t.splits.settled;
  return (
    <ListRow
      icon="person-outline"
      color={tints.mint.text}
      tint={tints.mint.fill}
      title={person.name}
      caption={`${status} · ${formatDate(person.lastDate)}`}
      value={person.balance === 0 ? undefined : amount}
      valueTone={person.balance > 0 ? 'in' : 'danger'}
      chevron={person.balance === 0}
      first={first}
      dim={dim}
      onPress={onPress}
      accessibilityLabel={`${person.name}, ${status}`}
    />
  );
}

const styles = StyleSheet.create({
  emptyAdd: { alignSelf: 'center', marginTop: spacing.md },
  total: {
    backgroundColor: tints.mint.fill,
    borderRadius: radius.card,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  totalText: { ...type.cardTitle, color: tints.mint.text },
});
