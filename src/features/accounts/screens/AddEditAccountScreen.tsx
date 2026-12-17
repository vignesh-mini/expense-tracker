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
import type { RootStackParamList } from '@/navigation/types';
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

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<AccountType>(existing?.type ?? 'cash');
  // Negative openings are allowed: a card you already owe on starts below zero.
  // The field holds the MAGNITUDE only; the sign lives in `negative` (the toggle on the right).
  // Loading "-26292" here would double the sign on save and flip it to +26292.
  const [opening, setOpening] = useState(existing ? String(Math.abs(existing.openingBalance)) : '');
  const [negative, setNegative] = useState((existing?.openingBalance ?? 0) < 0);
  const [nameError, setNameError] = useState<string | null>(null);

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
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!accountId) return;
    const confirmed = await dialog.confirm({
      title: 'Delete this account?',
      message: 'Its transactions stay, but they will show "Unknown account" until you edit them.',
      confirmLabel: 'Delete',
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteAccount(accountId)).unwrap();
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
          <Pressable onPress={() => setNegative((current) => !current)} hitSlop={8} accessibilityRole="button">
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
        <Button title={accountId ? 'Save changes' : 'Add account'} onPress={onSave} loading={saving} />
        {accountId ? <Button title="Delete" variant="danger" onPress={onDelete} disabled={saving} /> : null}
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
  sign: { fontSize: 22, fontWeight: '700', color: colors.primaryLight, width: 24, textAlign: 'center' },
  hint: { fontSize: typography.small, color: colors.textMuted, marginTop: -spacing.sm, marginBottom: spacing.lg },
  footer: { marginTop: 'auto', paddingTop: spacing.md, gap: spacing.sm },
});
