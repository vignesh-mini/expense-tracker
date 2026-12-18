import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox } from '@/components/Checkbox';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectExpenseItems } from '@/features/expenses/expensesSlice';
import { selectGoals } from '@/features/goals/goalsSlice';
import { selectLedgerScope } from '@/features/household/selectors';
import { selectLoans } from '@/features/loans/loansSlice';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import type { RootStackParamList } from '@/navigation/types';
import { colors, spacing, typography } from '@/theme';
import {
  deleteAllAccounts,
  deleteAllGoals,
  deleteAllLoans,
  deleteAllRecurring,
  deleteTransactionsOfKinds,
} from '../dataTools';

type Props = NativeStackScreenProps<RootStackParamList, 'DataTools'>;

/**
 * Pick what to wipe, confirm once, done. Expenses are a separate, off-by-
 * default tick because they are the data people least expect to lose.
 */
export function DataToolsScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const transactions = useAppSelector(selectExpenseItems);
  const accounts = useAppSelector(selectAccounts);
  const rules = useAppSelector(selectRecurringRules);
  const loans = useAppSelector(selectLoans);
  const goals = useAppSelector(selectGoals);
  // Lesson 25: the wipe hits the ledger being VIEWED, which may be someone else's shared one.
  const scope = useAppSelector(selectLedgerScope);
  const shared = scope ? !scope.own : false;

  const counts = {
    incomeTransfers: transactions.filter((item) => item.kind !== 'expense').length,
    expenses: transactions.filter((item) => item.kind === 'expense').length,
    accounts: accounts.length,
    rules: rules.length,
    loans: loans.length,
    goals: goals.length,
  };

  const [wipeIncome, setWipeIncome] = useState(false);
  const [wipeAccounts, setWipeAccounts] = useState(false);
  const [wipeRules, setWipeRules] = useState(false);
  const [wipeLoans, setWipeLoans] = useState(false);
  const [wipeGoals, setWipeGoals] = useState(false);
  const [wipeExpenses, setWipeExpenses] = useState(false);
  const [busy, setBusy] = useState(false);

  const selected = [
    wipeIncome && `${counts.incomeTransfers} income & transfer entries`,
    wipeAccounts && `${counts.accounts} accounts`,
    wipeRules && `${counts.rules} recurring rules`,
    wipeLoans && `${counts.loans} loans`,
    wipeGoals && `${counts.goals} goals`,
    wipeExpenses && `${counts.expenses} expenses`,
  ].filter((item): item is string => Boolean(item));

  async function onDelete() {
    const confirmed = await dialog.confirm({
      title: 'Delete this data?',
      message: `This removes ${selected.join(', ')} from ${
        shared ? `the shared ledger "${scope?.label}", for everyone in it` : 'your account'
      }. It cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;

    setBusy(true);
    try {
      // Rules first: a rule that outlives its account or loan would keep creating entries.
      if (wipeRules) await dispatch(deleteAllRecurring()).unwrap();
      if (wipeLoans) await dispatch(deleteAllLoans()).unwrap();
      if (wipeGoals) await dispatch(deleteAllGoals()).unwrap();
      const kinds = [
        ...(wipeIncome ? (['income', 'transfer'] as const) : []),
        ...(wipeExpenses ? (['expense'] as const) : []),
      ];
      if (kinds.length > 0) await dispatch(deleteTransactionsOfKinds([...kinds])).unwrap();
      if (wipeAccounts) await dispatch(deleteAllAccounts()).unwrap();
      await dialog.alert('Done', 'The selected data has been removed.', {
        tone: 'success',
        icon: 'checkmark-circle-outline',
      });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not delete everything', String(error), { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        Start parts of your ledger over. Tick what to remove; everything else stays exactly as it is.
      </Text>
      {shared ? (
        <Text style={styles.sharedWarning}>
          You are viewing the shared ledger “{scope?.label}”. Anything removed here is removed for every member.
        </Text>
      ) : null}
      <Button
        title="Back up first"
        size="sm"
        variant="ghost"
        icon="cloud-upload-outline"
        iconPosition="left"
        onPress={() => navigation.navigate('Backup')}
        style={styles.backupFirst}
      />

      <Card title="Remove">
        <View style={styles.rows}>
          <Checkbox
            checked={wipeIncome}
            onChange={setWipeIncome}
            label={`Income & transfer entries (${counts.incomeTransfers})`}
          />
          <Checkbox checked={wipeAccounts} onChange={setWipeAccounts} label={`Accounts (${counts.accounts})`} />
          <Checkbox checked={wipeRules} onChange={setWipeRules} label={`Recurring rules (${counts.rules})`} />
          <Checkbox checked={wipeLoans} onChange={setWipeLoans} label={`Loans (${counts.loans})`} />
          <Checkbox checked={wipeGoals} onChange={setWipeGoals} label={`Savings goals (${counts.goals})`} />
        </View>
        <Text style={styles.hint}>
          Entries that pointed at a removed account, loan or goal keep their amounts and dates.
        </Text>
      </Card>

      <Card title="Danger zone">
        <View style={styles.rows}>
          <Checkbox checked={wipeExpenses} onChange={setWipeExpenses} label={`Expenses (${counts.expenses})`} />
        </View>
        <Text style={styles.hint}>Your spending history. Only tick this if you really want an empty ledger.</Text>
      </Card>

      <Button
        title={
          selected.length > 0 ? `Delete ${selected.length} ${selected.length === 1 ? 'group' : 'groups'}` : 'Delete'
        }
        variant="danger"
        icon="trash-outline"
        onPress={onDelete}
        disabled={selected.length === 0}
        loading={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sharedWarning: {
    color: colors.danger,
    fontSize: typography.small,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  backupFirst: { alignSelf: 'flex-start', marginBottom: spacing.md },
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  // Each Checkbox is already a 44px row (lesson 27), so the list needs almost no extra gap.
  rows: { gap: 2 },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: spacing.md },
});
