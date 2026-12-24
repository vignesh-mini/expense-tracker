import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextInput } from '@/components/TextInput';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { isLiability } from '@/features/accounts/selectors';
import { DayChips } from '@/features/expenses/components/DayChips';
import { addExpense, selectExpensesMutating } from '@/features/expenses/expensesSlice';
import { SETTLEMENT_CATEGORY } from '@/features/expenses/types';
import { smsDismissed } from '@/features/sms/smsInboxSlice';
import { dismissSms } from '@/services/smsReader';
import { useT } from '@/i18n';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { colors, radius, spacing, type } from '@/theme';
import {
  currencySymbol,
  formatAmountDraft,
  formatCurrency,
  isValidISODate,
  sanitizeAmountInput,
  todayISO,
} from '@/utils/format';
import { round2 } from '@/utils/money';
import { selectPersonByKey } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'SettleUp'>;

/**
 * Recording a friend paying you back (lesson 38). It saves an ordinary
 * transaction, kind income, so the money lands in the account it went to and
 * balances stay right; `settledWith` and SETTLEMENT_CATEGORY keep it out of
 * income totals, because it was your money all along.
 *
 * The amount starts at what they owe; a part payment is just a smaller number.
 */
export function SettleUpScreen({ route, navigation }: Props) {
  const t = useT();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const person = useAppSelector((state) => selectPersonByKey(state, route.params.personKey));
  const mutating = useAppSelector(selectExpensesMutating);
  const firstAccount = useAppSelector(
    (state) => selectAccounts(state).find((account) => !isLiability(account))?.id ?? null,
  );

  // Lesson 40: opened from a bank SMS, the money that actually arrived wins over the balance owed.
  const prefill = route.params.prefill;
  const [amount, setAmount] = useState(
    prefill ? String(prefill.amount) : person && person.balance > 0 ? String(person.balance) : '',
  );
  const [accountId, setAccountId] = useState<string | null>(prefill ? prefill.accountId : firstAccount);
  const [date, setDate] = useState(prefill?.date ?? todayISO());
  const [error, setError] = useState<string | undefined>();
  const release = useUnsavedDraft({ amount, accountId, date });

  const name = person?.name ?? '';

  async function onSave() {
    const parsed = Number(amount);
    if (!amount.trim() || Number.isNaN(parsed) || parsed <= 0) {
      setError(t.form.errors.amount);
      return;
    }
    if (!person || !isValidISODate(date)) return;
    const value = round2(parsed);
    try {
      await dispatch(
        addExpense({
          kind: 'income',
          title: t.splits.paidBackTitle(name),
          amount: value,
          category: SETTLEMENT_CATEGORY,
          date,
          note: '',
          accountId,
          toAccountId: null,
          recurringId: null,
          loanId: null,
          goalId: null,
          split: null,
          settledWith: name,
          smsRef: prefill?.smsRef ?? null,
        }),
      ).unwrap();
      if (prefill?.smsId) {
        dismissSms(prefill.smsId);
        dispatch(smsDismissed(prefill.smsId));
      }
      release();
      navigation.goBack();
      toast.show({ title: t.splits.savedToast(name, formatCurrency(value)), icon: 'checkmark-done-outline' });
    } catch (saveError) {
      void dialog.alert(t.common.couldNotSave, String(saveError), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.who}>{t.splits.paidBackTitle(name)}</Text>
      <Gradient tone="hero" style={[styles.hero, error ? styles.heroError : null]}>
        <Text style={styles.heroLabel}>{t.splits.amountLabel}</Text>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>{currencySymbol()}</Text>
          <TextInput
            value={formatAmountDraft(amount)}
            onChangeText={(text) => {
              setAmount(sanitizeAmountInput(text));
              setError(undefined);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.onPrimaryMuted}
            style={styles.amountInput}
            selectTextOnFocus
            accessibilityLabel={t.splits.amountLabel}
          />
        </View>
        {error ? <Text style={styles.heroErrorText}>{error}</Text> : null}
        <DayChips value={date} onChange={setDate} />
      </Gradient>

      <AccountPicker label={t.splits.receivedInto} value={accountId} onChange={setAccountId} showCards={false} />
      <Text style={styles.note}>{t.splits.settleNote}</Text>

      <View style={styles.footer}>
        <Button
          title={t.splits.settleUp}
          icon="checkmark"
          iconPosition="left"
          onPress={onSave}
          loading={mutating}
          disabled={!person}
        />
      </View>
    </Screen>
  );
}

// The hero matches the Add expense form's, so recording money feels the same everywhere.
const styles = StyleSheet.create({
  who: { ...type.cardTitle, color: colors.text, textAlign: 'center', marginBottom: spacing.md },
  hero: {
    borderRadius: radius.hero,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: 16,
    marginBottom: spacing.md,
  },
  heroError: { borderColor: colors.danger },
  heroLabel: { ...type.label, color: colors.onPrimaryMuted },
  heroErrorText: { ...type.caption, color: colors.dangerSoft, marginTop: spacing.xs },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  currency: { fontSize: 24, fontWeight: '600', color: colors.onPrimaryMuted },
  amountInput: { flex: 1, fontSize: 38, fontWeight: '700', color: colors.white, padding: 0 },
  note: { ...type.caption, color: colors.textMuted, marginBottom: spacing.md },
  footer: { marginTop: 'auto', paddingTop: spacing.xs },
});
