import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useToast } from '@/components/toast';
import { selectExpenseItems } from '@/features/expenses/expensesSlice';
import { selectRecurringRules } from '@/features/recurring/recurringSlice';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { colors, spacing, typography } from '@/theme';
import { sanitizeAmountInput } from '@/utils/format';
import { addAccount, deleteAccount, selectAccountsSaving, updateAccount } from '../accountsSlice';
import { selectAccountById } from '../selectors';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, type AccountInput, type AccountType } from '../types';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditAccount'>;

/** "" = not set (null); 1–31 = that day; anything else = undefined, which the form shows as an error. */
function parseDay(text: string): number | null | undefined {
  if (!text) return null;
  const day = Number(text);
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : undefined;
}

/** Add or edit one account: a name, a type tile, and the balance you started tracking from. */
export function AddEditAccountScreen({ route, navigation }: Props) {
  const t = useT();
  const accountId = route.params?.accountId;
  const existing = useAppSelector((state) => (accountId ? selectAccountById(state, accountId) : undefined));
  const saving = useAppSelector(selectAccountsSaving);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const [name, setName] = useState(existing?.name ?? '');
  // A new account starts on the type the caller asked for (the picker's "Add card" chip passes 'card').
  const [type, setType] = useState<AccountType>(existing?.type ?? route.params?.type ?? 'cash');
  // Negative openings are allowed: a card you already owe on starts below zero.
  // The field holds the MAGNITUDE only; the sign lives in `negative` (the toggle on the right).
  // Loading "-26292" here would double the sign on save and flip it to +26292.
  const [opening, setOpening] = useState(existing ? String(Math.abs(existing.openingBalance)) : '');
  const [negative, setNegative] = useState((existing?.openingBalance ?? 0) < 0);
  const [nameError, setNameError] = useState<string | null>(null);
  // Lesson 40: "1823" for "A/c *1823"; digits only, kept as typed.
  const [lastDigits, setLastDigits] = useState(existing?.lastDigits ?? '');
  // Lesson 41, cards only: kept as typed strings, turned into numbers on save.
  const [statementDay, setStatementDay] = useState(existing?.statementDay ? String(existing.statementDay) : '');
  const [dueDay, setDueDay] = useState(existing?.dueDay ? String(existing.dueDay) : '');
  const [creditLimit, setCreditLimit] = useState(existing?.creditLimit ? String(existing.creditLimit) : '');
  // Lesson 50: off for money that cannot be taken out quickly (an FD, PPF).
  const [emergency, setEmergency] = useState(existing?.emergency !== false);
  const [dayErrors, setDayErrors] = useState<{ statement?: string; due?: string }>({});

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft(
    { name, type, opening, negative, lastDigits, statementDay, dueDay, creditLimit, emergency },
    'account',
  );

  function validate(): AccountInput | null {
    if (!name.trim()) {
      setNameError(t.accountForm.nameMissing);
      return null;
    }
    setNameError(null);
    // Empty = not set; anything typed must be a real day of the month.
    const isCard = type === 'card';
    const statement = isCard ? parseDay(statementDay) : null;
    const due = isCard ? parseDay(dueDay) : null;
    const nextDayErrors = {
      statement: statement === undefined ? t.accountForm.dayInvalid : undefined,
      due: due === undefined ? t.accountForm.dayInvalid : undefined,
    };
    setDayErrors(nextDayErrors);
    if (statement === undefined || due === undefined) return null;
    const limit = Math.round((Number(creditLimit) || 0) * 100) / 100;
    const magnitude = Math.abs(Number(opening)) || 0;
    return {
      name: name.trim(),
      type,
      openingBalance: (Math.round(magnitude * 100) / 100) * (negative ? -1 : 1),
      // Cash has no number; three digits is the shortest a bank prints.
      lastDigits: type !== 'cash' && lastDigits.length >= 3 ? lastDigits : null,
      // Written as null (not left out) so changing a card into a bank account clears them.
      statementDay: statement,
      dueDay: due,
      creditLimit: isCard && limit > 0 ? limit : null,
      // Stored only when switched OFF; null keeps the default (counts) and suits cards, which never count.
      emergency: !isCard && !emergency ? false : null,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    try {
      if (accountId) await dispatch(updateAccount({ id: accountId, changes: input })).unwrap();
      else await dispatch(addAccount(input)).unwrap();
      releaseGuard(); // saved: this exit must not ask
      // "That worked", quietly (lesson 32): the form closes and the toast confirms it over the list.
      toast.show({ title: t.accountForm.saved, detail: input.name });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  // What still points at this account: shown in the delete confirm so nobody is surprised later.
  const usedByEntries = useAppSelector(selectExpenseItems).filter(
    (item) => accountId && (item.accountId === accountId || item.toAccountId === accountId),
  ).length;
  const usedByRules = useAppSelector(selectRecurringRules).filter(
    (rule) => accountId && (rule.accountId === accountId || rule.toAccountId === accountId),
  ).length;

  async function onDelete() {
    if (!accountId) return;
    const confirmed = await dialog.confirm({
      title: t.accountForm.deleteTitle,
      message: t.accountForm.usedBy(usedByEntries, usedByRules),
      confirmLabel: t.common.delete,
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteAccount(accountId)).unwrap();
      releaseGuard();
      toast.show({ title: t.form.deleted, detail: existing?.name, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotDelete, String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <TextField
        label={t.accountForm.name}
        labelIcon="pricetag-outline"
        value={name}
        onChangeText={setName}
        error={nameError ?? undefined}
        placeholder={t.accountForm.placeholder}
        autoFocus={!accountId}
        returnKeyType="done"
      />

      <Text style={styles.label}>{t.accountForm.type}</Text>
      <View style={styles.grid}>
        {ACCOUNT_TYPES.map((key) => {
          const meta = ACCOUNT_TYPE_META[key];
          const selected = key === type;
          return (
            <Pressable
              key={key}
              onPress={() => {
                setType(key);
                // The card field is labelled "Amount owed", so a typed 5000 must mean -5000 (it used to
                // default to +5000 and RAISE net worth). Editing keeps whatever sign was saved.
                if (!existing) setNegative(key === 'card');
              }}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={t.accountTypes[key]}
            >
              <IconTile icon={meta.icon} active={selected} color={meta.color} size={50} iconSize={24} />
              <Text
                style={[styles.tileLabel, selected && styles.tileLabelSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {t.accountTypes[key]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label={type === 'card' ? t.accountForm.openingOwed : t.accountForm.opening}
        labelIcon="wallet-outline"
        value={opening}
        onChangeText={(text) => setOpening(sanitizeAmountInput(text))}
        keyboardType="decimal-pad"
        placeholder="0"
        rightAccessory={
          // A full 44px square (audit M17) and a label that says what the tap DOES: a screen reader
          // announcing "minus" or "plus" told nobody what the glyph was for (audit L9).
          <Pressable
            onPress={() => setNegative((current) => !current)}
            style={styles.signButton}
            accessibilityRole="button"
            accessibilityLabel={negative ? t.accountForm.makePositive : t.accountForm.makeNegative}
          >
            <Text style={styles.sign}>{negative ? '−' : '+'}</Text>
          </Pressable>
        }
      />
      <Text style={styles.hint}>{type === 'card' ? t.accountForm.cardHint : t.accountForm.hint}</Text>

      {type !== 'cash' ? (
        <>
          <TextField
            label={t.accountForm.lastDigits}
            labelIcon="chatbox-ellipses-outline"
            value={lastDigits}
            onChangeText={(text) => setLastDigits(text.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            placeholder="1823"
            maxLength={6}
          />
          <Text style={styles.hint}>{t.accountForm.lastDigitsHint}</Text>
        </>
      ) : null}

      {type !== 'card' ? (
        <>
          <View style={styles.checkRow}>
            <Checkbox checked={emergency} onChange={setEmergency} label={t.emergency.toggle} />
          </View>
          <Text style={styles.hint}>{t.emergency.toggleHint}</Text>
        </>
      ) : null}

      {/* Lesson 41: the days on the card statement turn the balance into bills (cardCycle.ts). */}
      {type === 'card' ? (
        <>
          <Text style={styles.label}>{t.accountForm.billingTitle}</Text>
          <View style={styles.pair}>
            <View style={styles.half}>
              <TextField
                label={t.accountForm.statementDay}
                labelIcon="document-text-outline"
                value={statementDay}
                onChangeText={(text) => setStatementDay(text.replace(/\D/g, '').slice(0, 2))}
                error={dayErrors.statement}
                keyboardType="number-pad"
                placeholder="25"
                maxLength={2}
              />
            </View>
            <View style={styles.half}>
              <TextField
                label={t.accountForm.dueDay}
                labelIcon="alarm-outline"
                value={dueDay}
                onChangeText={(text) => setDueDay(text.replace(/\D/g, '').slice(0, 2))}
                error={dayErrors.due}
                keyboardType="number-pad"
                placeholder="14"
                maxLength={2}
              />
            </View>
          </View>
          <TextField
            label={t.accountForm.creditLimit}
            labelIcon="speedometer-outline"
            value={creditLimit}
            onChangeText={(text) => setCreditLimit(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="100000"
          />
          <Text style={styles.hint}>{t.accountForm.billingHint}</Text>
        </>
      ) : null}

      <View style={styles.footer}>
        <Button
          title={accountId ? t.common.saveChanges : t.nav.addAccount}
          icon={accountId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {accountId ? (
          <View style={styles.extras}>
            <Button
              title={t.common.delete}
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
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  grid: { flexDirection: 'row', marginBottom: spacing.lg },
  tile: { width: '25%', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11.5, fontWeight: '600', color: colors.text, textAlign: 'center', paddingHorizontal: 2 },
  tileLabelSelected: { color: colors.text, fontWeight: '800' },
  signButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sign: { fontSize: 22, fontWeight: '700', color: colors.primaryLight, width: 24, textAlign: 'center' },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.lg },
  checkRow: { marginBottom: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
