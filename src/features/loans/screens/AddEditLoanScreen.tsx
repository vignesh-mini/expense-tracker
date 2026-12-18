import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TextInputRef } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { DateField } from '@/components/DateField';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { TextField } from '@/components/TextField';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { addRecurring, deleteRecurring, selectRecurringRules } from '@/features/recurring/recurringSlice';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { colors, spacing, typography } from '@/theme';
import { sanitizeAmountInput, todayISO } from '@/utils/format';
import { emiRuleFor } from '../emiRule';
import { addLoan, deleteLoan, selectLoansSaving, updateLoan } from '../loansSlice';
import { selectLoanById } from '../selectors';
import {
  DIRECTION_LABEL,
  LOAN_DIRECTIONS,
  LOAN_TYPE_META,
  LOAN_TYPES,
  type LoanDirection,
  type LoanInput,
  type LoanType,
} from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditLoan'>;

type FieldErrors = Partial<Record<'title' | 'principal' | 'dueDay', string>>;

const DIRECTION_OPTIONS = LOAN_DIRECTIONS.map((key) => ({ key, label: DIRECTION_LABEL[key] }));

/** The terms of one loan. Payments are recorded elsewhere, as transactions tagged with the loan. */
export function AddEditLoanScreen({ route, navigation }: Props) {
  const loanId = route.params?.loanId;
  const existing = useAppSelector((state) => (loanId ? selectLoanById(state, loanId) : undefined));
  const saving = useAppSelector(selectLoansSaving);
  const accounts = useAppSelector(selectAccounts);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const [direction, setDirection] = useState<LoanDirection>(existing?.direction ?? 'owed');
  const [type, setType] = useState<LoanType>(existing?.type ?? 'personal');
  const [party, setParty] = useState(existing?.party ?? '');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [principal, setPrincipal] = useState(existing ? String(existing.principal) : '');
  const [interestRate, setInterestRate] = useState(existing ? String(existing.interestRate) : '');
  const [emi, setEmi] = useState(existing?.emi ? String(existing.emi) : '');
  const [dueDay, setDueDay] = useState(existing?.dueDay ? String(existing.dueDay) : '');
  const [startDate, setStartDate] = useState(existing?.startDate ?? todayISO());
  const [tenure, setTenure] = useState(existing?.tenureMonths ? String(existing.tenureMonths) : '');
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.accountId : (accounts[0]?.id ?? null));
  const [note, setNote] = useState(existing?.note ?? '');
  const [closed, setClosed] = useState(existing?.closed ?? false);
  // New loans with an EMI and a due day get a recurring rule unless the user unticks this.
  const [createRule, setCreateRule] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});

  // One ref per field after the first, so each "Next" key moves the focus down the form. On iOS
  // the decimal and number pads have no return key at all, so from the amount down the chain
  // only works on Android; it costs nothing on iOS.
  const partyRef = useRef<TextInputRef>(null);
  const principalRef = useRef<TextInputRef>(null);
  const interestRef = useRef<TextInputRef>(null);
  const emiRef = useRef<TextInputRef>(null);
  const dueDayRef = useRef<TextInputRef>(null);
  const tenureRef = useRef<TextInputRef>(null);

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft(
    {
      direction,
      type,
      party,
      title,
      principal,
      interestRate,
      emi,
      dueDay,
      startDate,
      tenure,
      accountId,
      note,
      closed,
      createRule,
    },
    'loan',
  );

  const owed = direction === 'owed';
  const numberOrNull = (text: string) => (text.trim() === '' ? null : Number(text));

  function validate(): LoanInput | null {
    const next: FieldErrors = {};
    const parsedPrincipal = Number(principal);
    const parsedDueDay = numberOrNull(dueDay);
    if (!title.trim()) next.title = owed ? 'Name the loan, e.g. Gold loan' : 'Name it, e.g. Lent to Suresh';
    if (!principal.trim() || Number.isNaN(parsedPrincipal) || parsedPrincipal <= 0) next.principal = 'Enter the amount';
    if (parsedDueDay !== null && (parsedDueDay < 1 || parsedDueDay > 28)) next.dueDay = 'Use a day from 1 to 28';
    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      direction,
      type,
      party: party.trim(),
      title: title.trim(),
      principal: Math.round(parsedPrincipal * 100) / 100,
      interestRate: Number(interestRate) || 0,
      emi: numberOrNull(emi),
      dueDay: parsedDueDay,
      startDate,
      tenureMonths: numberOrNull(tenure),
      accountId,
      note: note.trim(),
      closed,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    try {
      if (loanId) {
        await dispatch(updateLoan({ id: loanId, changes: input })).unwrap();
      } else {
        const created = await dispatch(addLoan(input)).unwrap();
        // The EMI becomes a recurring rule: auto-entry on the due day plus a reminder (lesson 18).
        if (createRule && created.emi && created.dueDay) {
          await dispatch(addRecurring(emiRuleFor(created, todayISO()))).unwrap();
        }
      }
      releaseGuard(); // saved: this exit must not ask
      // "That worked", quietly (lesson 32): the form closes and the toast confirms it over the list.
      toast.show({ title: 'Saved', detail: input.title });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  // Rules that pay this loan (normally one EMI rule). They go when the loan goes.
  const linkedRules = useAppSelector(selectRecurringRules).filter((rule) => loanId && rule.loanId === loanId);

  async function onDelete() {
    if (!loanId) return;
    const confirmed = await dialog.confirm({
      title: 'Delete this loan?',
      message:
        linkedRules.length > 0
          ? 'Payments already recorded stay in your history. Its EMI rule is deleted too, so no new EMI entries are added.'
          : 'Payments already recorded stay in your history.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      // Rules first: if the loan went first and a rule delete failed, the rule would be orphaned.
      for (const rule of linkedRules) await dispatch(deleteRecurring(rule.id)).unwrap();
      await dispatch(deleteLoan(loanId)).unwrap();
      releaseGuard();
      toast.show({ title: 'Deleted', detail: existing?.title, icon: 'trash-outline', tint: 'peach' });
      navigation.popTo('Loans');
    } catch (error) {
      void dialog.alert('Could not delete', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <View style={styles.centered}>
        <Segmented options={DIRECTION_OPTIONS} value={direction} onChange={setDirection} />
      </View>

      <Text style={styles.label}>Type</Text>
      <View style={styles.grid}>
        {LOAN_TYPES.map((key) => {
          const meta = LOAN_TYPE_META[key];
          const selected = key === type;
          return (
            <Pressable
              key={key}
              onPress={() => setType(key)}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={meta.label}
            >
              <IconTile icon={meta.icon} active={selected} color={meta.color} size={50} iconSize={24} />
              <Text
                style={[styles.tileLabel, selected && styles.tileLabelSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label="Title"
        labelIcon="pricetag-outline"
        value={title}
        onChangeText={setTitle}
        error={errors.title}
        placeholder={owed ? 'Gold loan' : 'Lent to Suresh'}
        // A new loan opens with the keyboard on the first typed field, like the other forms.
        autoFocus={!loanId}
        returnKeyType="next"
        // "submit" keeps the keyboard up between fields; the default would dismiss it.
        submitBehavior="submit"
        onSubmitEditing={() => partyRef.current?.focus()}
      />
      <TextField
        ref={partyRef}
        label={owed ? 'Lender (bank, shop, person)' : 'Borrower'}
        labelIcon="business-outline"
        value={party}
        onChangeText={setParty}
        placeholder={owed ? 'Muthoot' : 'Suresh'}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => principalRef.current?.focus()}
      />
      <TextField
        ref={principalRef}
        label={owed ? 'Amount borrowed (₹)' : 'Amount lent (₹)'}
        labelIcon="cash-outline"
        value={principal}
        onChangeText={(text) => setPrincipal(sanitizeAmountInput(text))}
        error={errors.principal}
        keyboardType="decimal-pad"
        placeholder="0"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => interestRef.current?.focus()}
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            ref={interestRef}
            label="Interest % / year"
            labelIcon="trending-up-outline"
            value={interestRate}
            onChangeText={(text) => setInterestRate(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="0"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emiRef.current?.focus()}
          />
        </View>
        <View style={styles.half}>
          <TextField
            ref={emiRef}
            label={owed ? 'EMI (₹)' : 'Instalment (₹)'}
            labelIcon="calendar-number-outline"
            value={emi}
            onChangeText={(text) => setEmi(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="optional"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => dueDayRef.current?.focus()}
          />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            ref={dueDayRef}
            label="Due day of month"
            labelIcon="calendar-outline"
            value={dueDay}
            onChangeText={(text) => setDueDay(text.replace(/[^0-9]/g, '').slice(0, 2))}
            error={errors.dueDay}
            keyboardType="number-pad"
            placeholder="1 - 28"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => tenureRef.current?.focus()}
          />
        </View>
        <View style={styles.half}>
          <TextField
            ref={tenureRef}
            label="Tenure (months)"
            labelIcon="time-outline"
            value={tenure}
            onChangeText={(text) => setTenure(text.replace(/[^0-9]/g, '').slice(0, 3))}
            keyboardType="number-pad"
            placeholder="optional"
            returnKeyType="done"
          />
        </View>
      </View>

      <DateField label="Started on" value={startDate} onChange={setStartDate} />
      <AccountPicker label={owed ? 'Pay from' : 'Repaid into'} value={accountId} onChange={setAccountId} />

      {!loanId ? (
        <View style={styles.checkRow}>
          <Checkbox
            checked={createRule}
            onChange={setCreateRule}
            label={owed ? 'Create a monthly EMI rule (auto-entry + reminder)' : 'Create a monthly repayment rule'}
          />
          <Text style={styles.hint}>
            Needs an EMI amount and a due day. You can edit the rule later under Recurring.
          </Text>
        </View>
      ) : (
        <View style={styles.checkRow}>
          <Checkbox checked={closed} onChange={setClosed} label="Closed (fully settled)" />
        </View>
      )}

      <TextField
        label="Note (optional)"
        labelIcon="document-text-outline"
        value={note}
        onChangeText={setNote}
        placeholder="Pledged 20 g, receipt no. 1234"
      />

      <View style={styles.footer}>
        <Button
          title={loanId ? 'Save changes' : 'Add loan'}
          icon={loanId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {loanId ? (
          <View style={styles.extras}>
            <Button
              title="Delete"
              size="sm"
              variant="danger"
              icon="trash-outline"
              iconPosition="left"
              onPress={onDelete}
              disabled={saving}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', marginBottom: spacing.md },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md, marginBottom: spacing.lg },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11.5, fontWeight: '600', color: colors.text, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.text, fontWeight: '800' },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  checkRow: { marginBottom: spacing.md, gap: spacing.xs },
  hint: { fontSize: typography.small, color: colors.textMuted, marginLeft: 30 },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
