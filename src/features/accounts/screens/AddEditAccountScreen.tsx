import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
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

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditAccount'>;

/** Add or edit one account: a name, a type tile, and the balance you started tracking from. */
export function AddEditAccountScreen({ route, navigation }: Props) {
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

  // Back asks "Discard changes?" while any field differs from what the form opened with (audit M13).
  const releaseGuard = useUnsavedDraft({ name, type, opening, negative }, 'account');

  function validate(): AccountInput | null {
    if (!name.trim()) {
      setNameError('Give the account a name');
      return null;
    }
    setNameError(null);
    const magnitude = Math.abs(Number(opening)) || 0;
    return { name: name.trim(), type, openingBalance: (Math.round(magnitude * 100) / 100) * (negative ? -1 : 1) };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    try {
      if (accountId) await dispatch(updateAccount({ id: accountId, changes: input })).unwrap();
      else await dispatch(addAccount(input)).unwrap();
      releaseGuard(); // saved: this exit must not ask
      // "That worked", quietly (lesson 32): the form closes and the toast confirms it over the list.
      toast.show({ title: 'Saved', detail: input.name });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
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
    const uses = [
      usedByEntries > 0 && `${usedByEntries} ${usedByEntries === 1 ? 'transaction' : 'transactions'}`,
      usedByRules > 0 && `${usedByRules} recurring ${usedByRules === 1 ? 'rule' : 'rules'}`,
    ].filter((item): item is string => Boolean(item));
    const confirmed = await dialog.confirm({
      title: 'Delete this account?',
      message:
        uses.length > 0
          ? `${uses.join(' and ')} use this account. They stay, but show "Unknown account" and stop counting towards any balance until you edit them.`
          : 'Nothing uses this account yet, so nothing else changes.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteAccount(accountId)).unwrap();
      releaseGuard();
      toast.show({ title: 'Deleted', detail: existing?.name, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not delete', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <TextField
        label="Name"
        labelIcon="pricetag-outline"
        value={name}
        onChangeText={setName}
        error={nameError ?? undefined}
        placeholder="e.g. SBI savings, Wallet cash"
        autoFocus={!accountId}
        returnKeyType="done"
      />

      <Text style={styles.label}>Type</Text>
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
        label={type === 'card' ? 'Amount owed when you started' : 'Opening balance'}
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
            accessibilityLabel={negative ? 'Make the opening balance positive' : 'Make the opening balance negative'}
          >
            <Text style={styles.sign}>{negative ? '−' : '+'}</Text>
          </Pressable>
        }
      />
      <Text style={styles.hint}>
        {type === 'card'
          ? 'Card balances are what you owe; the app shows them in red. Tap the sign to make the opening amount negative.'
          : 'The balance on the day you started tracking. Everything after this is worked out from your transactions.'}
      </Text>

      <View style={styles.footer}>
        <Button
          title={accountId ? 'Save changes' : 'Add account'}
          icon={accountId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {/* One Delete recipe (audit M14): the transaction form's small peach chip, centred under Save. */}
        {accountId ? (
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
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
