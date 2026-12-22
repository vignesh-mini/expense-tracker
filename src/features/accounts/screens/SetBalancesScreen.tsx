import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { TextInput, type TextInputRef } from '@/components/TextInput';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectAccountsLoading, selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import { useToast } from '@/components/toast';
import { useUnsavedGuard } from '@/navigation/useUnsavedGuard';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, type, typography } from '@/theme';
import { formatCurrency, sanitizeAmountInput } from '@/utils/format';
import { selectAccountsSaving, setCurrentBalances } from '../accountsSlice';
import { isLiability, selectAccountBalances, type AccountBalance } from '../selectors';
import { ACCOUNT_TYPE_META } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'SetBalances'>;

/**
 * "What does your bank app say right now?" for every account at once.
 *
 * An account's balance is opening + in − out, and most people add their
 * accounts with an opening of 0 and start recording spending. The result is a
 * bank account at −₹1,86,191, which is the maths being honest about a missing
 * starting point. Asking for the opening balance does not help: nobody knows
 * what their account held on the day they installed the app. They DO know what
 * it holds today, so this screen asks that and works the opening out
 * (`openingForBalance`, pure and tested); the transactions stay untouched.
 *
 * Blank fields are left alone, so the user can fix just the two accounts that
 * look wrong. Cards ask for what is OWED, as a positive number, because that is
 * what a card statement prints.
 */
export function SetBalancesScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const rows = useAppSelector(selectAccountBalances);
  const saving = useAppSelector(selectAccountsSaving);
  // Two hooks, then combine: `a || useX()` would skip a hook call on some renders.
  const accountsLoading = useAppSelector(selectAccountsLoading);
  const expensesLoading = useAppSelector(selectExpensesLoading);
  const loading = accountsLoading || expensesLoading;
  // account id -> what the user typed; untouched accounts have no key.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  // Next-key focus chain (audit): one ref per account, read only in handlers.
  const inputs = useRef<Record<string, TextInputRef | null>>({});

  const filled = Object.entries(drafts).filter(([, text]) => text.trim() !== '');
  const release = useUnsavedGuard(filled.length > 0, 'balances');

  const holdings = rows.filter((row) => !isLiability(row.account));
  const cards = rows.filter((row) => isLiability(row.account));
  const ordered = [...holdings, ...cards];
  const focusAfter = (id: string) => {
    const index = ordered.findIndex((row) => row.account.id === id);
    const next = ordered[index + 1];
    if (next) inputs.current[next.account.id]?.focus();
  };

  async function onSave() {
    // A card's field is "owed now", so its balance is the negative of what was typed.
    const targets = filled.map(([id, text]) => {
      const owed = cards.some((row) => row.account.id === id);
      const amount = Number(text);
      return { id, balance: owed ? -amount : amount };
    });
    try {
      const changed = await dispatch(setCurrentBalances(targets)).unwrap();
      release();
      toast.show({ title: `${changed} ${changed === 1 ? 'balance' : 'balances'} updated`, icon: 'wallet-outline' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Could not save', String(error), { tone: 'danger' });
    }
  }

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        <SkeletonRows count={6} />
      </Screen>
    );
  }

  const renderRow = (row: AccountBalance, index: number) => (
    <BalanceRow
      key={row.account.id}
      row={row}
      first={index === 0}
      value={drafts[row.account.id] ?? ''}
      onChange={(text) => setDrafts((current) => ({ ...current, [row.account.id]: sanitizeAmountInput(text) }))}
      inputRef={(input) => {
        inputs.current[row.account.id] = input;
      }}
      onSubmit={() => focusAfter(row.account.id)}
      last={row === ordered[ordered.length - 1]}
    />
  );

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>
        Type what your bank app, wallet or card statement shows right now. The app works out the starting balance; your
        entries stay exactly as they are. Leave a field empty to keep that account as it is.
      </Text>

      {holdings.length > 0 ? <Card title="Money you hold · balance now">{holdings.map(renderRow)}</Card> : null}
      {cards.length > 0 ? <Card title="Credit cards · owed now">{cards.map(renderRow)}</Card> : null}

      <Button
        title={filled.length > 1 ? `Save ${filled.length} balances` : 'Save balance'}
        icon="checkmark"
        iconPosition="left"
        onPress={onSave}
        loading={saving}
        disabled={filled.length === 0}
        style={styles.save}
      />
    </Screen>
  );
}

/** Icon, name, "App shows ₹…" and a right-aligned amount field. */
function BalanceRow({
  row,
  first,
  last,
  value,
  onChange,
  inputRef,
  onSubmit,
}: {
  row: AccountBalance;
  first: boolean;
  last: boolean;
  value: string;
  onChange: (text: string) => void;
  inputRef: (input: TextInputRef | null) => void;
  onSubmit: () => void;
}) {
  const meta = ACCOUNT_TYPE_META[row.account.type];
  const card = isLiability(row.account);
  // What the app shows today, in the same words the field asks for.
  const shows = card
    ? `App shows owed ${formatCurrency(Math.max(0, -row.balance))}`
    : `App shows ${formatCurrency(row.balance)}`;
  const suspicious = !card && row.balance < 0;
  return (
    <View style={[styles.row, !first && styles.divider]}>
      <IconTile icon={meta.icon} color={meta.color} />
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {row.account.name}
        </Text>
        <Text style={[styles.caption, suspicious && styles.captionWarn]} numberOfLines={1}>
          {shows}
        </Text>
      </View>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChange}
        placeholder="₹ 0.00"
        placeholderTextColor={colors.textMuted}
        keyboardType="decimal-pad"
        returnKeyType={last ? 'done' : 'next'}
        submitBehavior={last ? 'blurAndSubmit' : 'submit'}
        onSubmitEditing={onSubmit}
        style={styles.input}
        accessibilityLabel={`${row.account.name}, ${card ? 'amount owed now' : 'balance now'}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: typography.body, color: colors.textMuted, marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md - 4, minHeight: 56, paddingVertical: spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  body: { flex: 1 },
  name: { ...type.listTitle, color: colors.text },
  caption: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  captionWarn: { color: colors.danger },
  // Focus feedback is border colour only (lesson 26 Android focus rule): no shadow on inputs.
  input: {
    width: 116,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    textAlign: 'right',
    fontSize: typography.body,
    fontWeight: '700',
    color: colors.text,
    backgroundColor: colors.background,
  },
  save: { marginTop: spacing.sm },
});
