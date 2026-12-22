import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDialog } from '@/components/dialog';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';
import { addAccount, selectAccounts } from '../accountsSlice';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, type Account, type AccountType } from '../types';

interface AccountPickerProps {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  /** offer a "None" chip (expenses and income can go untracked; transfers cannot) */
  allowNone?: boolean;
  /** hide one account, e.g. the "from" side when picking "to" */
  exclude?: string | null;
  error?: string;
  /**
   * Offer "Credit card" even when there are no cards yet. Income forms pass false: money is
   * rarely RECEIVED into a card, so the chip only appears there if a card already exists
   * (release audit L12).
   */
  showCards?: boolean;
}

/** The second row's caption and its add chip, per type. */
const TYPE_COPY: Record<AccountType, { which: string; add: string }> = {
  cash: { which: 'Which cash?', add: 'Add cash' },
  bank: { which: 'Which bank account?', add: 'Add bank' },
  card: { which: 'Which credit card?', add: 'Add card' },
  wallet: { which: 'Which UPI / wallet?', add: 'Add wallet' },
};

/**
 * Two steps, the way people think about paying: first HOW (Cash, Bank,
 * Credit card, UPI / wallet), then WHICH one. The old picker put every
 * account in one strip, so "Paid from: KOTAK" did not say whether that was
 * the bank account or the card, and a long list hid the one you wanted.
 *
 * - Tap a type with exactly ONE account of it and that account is selected
 *   straight away; the second row still shows it (and an Add chip) so you see
 *   which one. Cash with a single account skips the second row: cash is cash.
 * - Tap Cash with NO cash account and a "Cash" account (opening balance 0) is
 *   created and selected in one step, because "I paid cash" should never send
 *   the user to a form first.
 * - Tap Bank / Credit card / UPI with none yet and the second row is just the
 *   Add chip, which opens the account form on that type (route param).
 *
 * The open type is DERIVED from the selected account when there is one
 * (editing an old entry opens on its type with no effect needed); local state
 * only remembers a type tapped while no account of it is chosen yet.
 *
 * Paying a card bill is a transfer from the bank INTO the card: the card's
 * negative balance rises towards zero, and nothing is counted as spending
 * twice (lesson 15).
 */
export function AccountPicker({
  label,
  value,
  onChange,
  allowNone = true,
  exclude,
  error,
  showCards = true,
}: AccountPickerProps) {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const accounts = useAppSelector(selectAccounts).filter((account) => account.id !== exclude);
  const [openType, setOpenType] = useState<AccountType | null>(null);
  const [creatingCash, setCreatingCash] = useState(false);

  const selected = accounts.find((account) => account.id === value);
  const activeType = selected?.type ?? openType;
  const ofType = (type: AccountType) => accounts.filter((account) => account.type === type);
  // An existing card is always offered (a refund can land on one); an empty "Credit card" is opt-out.
  const types = ACCOUNT_TYPES.filter((type) => type !== 'card' || showCards || ofType('card').length > 0);

  async function pickType(type: AccountType) {
    setOpenType(type);
    const matches = ofType(type);
    if (matches.length === 1) {
      onChange(matches[0].id);
      return;
    }
    // Several: keep the current choice if it is already of this type, otherwise ask "which one?".
    if (selected?.type !== type) onChange(null);
    if (type !== 'cash' || matches.length > 0) return;

    // No cash account yet: create one and select it (the user said "cash", nothing more to ask).
    setCreatingCash(true);
    try {
      const created = await dispatch(addAccount({ name: 'Cash', type: 'cash', openingBalance: 0 })).unwrap();
      onChange(created.id);
    } catch (reason) {
      void dialog.alert('Could not add Cash', String(reason), { tone: 'danger' });
    } finally {
      setCreatingCash(false);
    }
  }

  function pickNone() {
    setOpenType(null);
    onChange(null);
  }

  const typeAccounts = activeType ? ofType(activeType) : [];
  // Cash with one account (or being created right now) needs no "which one?" row.
  const showSecondRow = activeType !== null && !(activeType === 'cash' && (typeAccounts.length <= 1 || creatingCash));

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="wallet-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {allowNone ? (
          <Chip label="None" icon="remove-circle-outline" selected={activeType === null} onPress={pickNone} />
        ) : null}
        {types.map((type) => {
          const meta = ACCOUNT_TYPE_META[type];
          return (
            <Chip
              key={type}
              label={type === 'cash' && creatingCash ? 'Adding…' : meta.label}
              icon={meta.icon}
              color={meta.color}
              selected={activeType === type}
              onPress={() => void pickType(type)}
            />
          );
        })}
      </ScrollView>

      {showSecondRow && activeType ? (
        <>
          <View style={styles.subLabel}>
            <Ionicons name={ACCOUNT_TYPE_META[activeType].icon} size={13} color={ACCOUNT_TYPE_META[activeType].color} />
            <Text style={styles.subLabelText}>{TYPE_COPY[activeType].which}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {typeAccounts.map((account: Account) => (
              <Chip
                key={account.id}
                label={account.name}
                icon={ACCOUNT_TYPE_META[account.type].icon}
                color={ACCOUNT_TYPE_META[account.type].color}
                selected={value === account.id}
                onPress={() => onChange(account.id)}
              />
            ))}
            <Chip
              label={TYPE_COPY[activeType].add}
              icon="add"
              selected={false}
              onPress={() => navigation.navigate('AddEditAccount', { type: activeType })}
              dashed
            />
          </ScrollView>
        </>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

interface ChipProps {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  selected: boolean;
  onPress: () => void;
  color?: string;
  dashed?: boolean;
}

function Chip({ label, icon, selected, onPress, color, dashed }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, dashed && styles.chipDashed]}
      // A 36px chip plus 4px of slop each side is the 44px touch target (release audit M17); the
      // strip pads 4px so the slop stays inside the scroll view, where touches are delivered.
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
    >
      {selected ? (
        <Gradient style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={colors.white} />
          <Text style={[styles.chipText, styles.chipTextSelected]} numberOfLines={1}>
            {label}
          </Text>
        </Gradient>
      ) : (
        <View style={styles.chipFill}>
          <Ionicons name={icon} size={16} color={color ?? colors.textMuted} />
          <Text style={styles.chipText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  chips: { gap: spacing.sm, paddingVertical: 4 },
  subLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.xs + 2,
  },
  subLabelText: { fontSize: typography.small, fontWeight: '700', color: colors.textMuted },
  chip: {
    minHeight: 36,
    borderRadius: radius.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: 180,
  },
  chipFill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  chipSelected: { borderColor: colors.primary },
  chipDashed: { borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: 'transparent' },
  chipText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  chipTextSelected: { color: colors.white },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
