import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { useDialog } from '@/components/dialog';
import { FieldLabel } from '@/components/FieldLabel';
import { IconTile } from '@/components/IconTile';
import { ListRow } from '@/components/ListRow';
import { colors, radius, shadow, spacing, type, typography } from '@/theme';
import { addAccount, selectAccounts } from '../accountsSlice';
import { ACCOUNT_TYPES, ACCOUNT_TYPE_META, type AccountType } from '../types';

interface AccountPickerProps {
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
  /** offer a "None" row (expenses and income can go untracked; transfers cannot) */
  allowNone?: boolean;
  /** hide one account, e.g. the "from" side when picking "to" */
  exclude?: string | null;
  error?: string;
  /**
   * Offer "Credit card" even when there are no cards yet. Income forms pass false: money is
   * rarely RECEIVED into a card, so cards only appear there if one already exists
   * (release audit L12).
   */
  showCards?: boolean;
}

/** Section headings and add-chip labels, per type. */
const TYPE_COPY: Record<AccountType, { section: string; add: string }> = {
  cash: { section: 'Cash', add: 'Cash' },
  bank: { section: 'Bank accounts', add: 'Bank' },
  card: { section: 'Credit cards', add: 'Credit card' },
  wallet: { section: 'UPI / wallets', add: 'UPI / wallet' },
};

/**
 * "Paid from" as ONE dropdown field. Closed, it reads like the answer: the
 * account's icon, its name and its kind ("HDFC · Credit card"). Tap it and
 * the choices unfold underneath, GROUPED BY KIND (Cash, Bank accounts, Credit
 * cards, UPI / wallets) as plain vertical rows; pick one and it folds shut.
 * Two earlier versions used horizontal chip strips, and on a phone the last
 * chips sat off-screen where nobody saw them (a real-device screenshot showed
 * "UPI" cut in half). A vertical list shows everything and gives every row a
 * full-width touch target.
 *
 * - A kind with no accounts yet has no section; the small "+ Bank",
 *   "+ Credit card" chips at the bottom (they WRAP, they never scroll) open
 *   the account form on that type.
 * - Cash is the exception: with no cash account, the Cash section still shows
 *   a "Cash" row, and tapping it creates a "Cash" account (opening 0) and
 *   selects it, so "I paid cash" never detours through a form.
 *
 * Inline rather than a modal, like the category dropdown above it on the
 * form: the user keeps the amount and the category in view while choosing.
 * Paying a card bill is a transfer from the bank INTO the card (lesson 15).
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
  const [open, setOpen] = useState(false);
  const [creatingCash, setCreatingCash] = useState(false);

  const selected = accounts.find((account) => account.id === value);
  const ofType = (kind: AccountType) => accounts.filter((account) => account.type === kind);
  // Sections: every kind that has accounts, plus Cash always (its empty row creates one).
  const sections = ACCOUNT_TYPES.filter((kind) => kind === 'cash' || ofType(kind).length > 0);
  // Add chips: every kind (Cash only once one exists: its empty row already creates it), and no
  // card chip on income forms unless a card exists (audit L12).
  const addKinds = ACCOUNT_TYPES.filter(
    (kind) =>
      (kind !== 'cash' || ofType('cash').length > 0) && (kind !== 'card' || showCards || ofType('card').length > 0),
  );

  function pick(id: string | null) {
    onChange(id);
    setOpen(false);
  }

  async function createCash() {
    setCreatingCash(true);
    try {
      const created = await dispatch(addAccount({ name: 'Cash', type: 'cash', openingBalance: 0 })).unwrap();
      pick(created.id);
    } catch (reason) {
      void dialog.alert('Could not add Cash', String(reason), { tone: 'danger' });
    } finally {
      setCreatingCash(false);
    }
  }

  const selectedMeta = selected ? ACCOUNT_TYPE_META[selected.type] : null;
  const check = <Ionicons name="checkmark-circle" size={20} color={colors.primary} />;

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="wallet-outline" />
      <View style={[styles.box, error ? styles.boxError : null]}>
        {/* ----- the closed field: reads like the answer ----- */}
        <Pressable
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.field, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${label}: ${selected ? `${selected.name}, ${selectedMeta?.label}` : 'not chosen'}. Tap to change`}
        >
          <IconTile
            icon={selectedMeta?.icon ?? 'wallet-outline'}
            color={selectedMeta?.color ?? colors.textMuted}
            size={36}
            iconSize={18}
          />
          <View style={styles.fieldBody}>
            <Text style={[styles.fieldValue, !selected && styles.placeholder]} numberOfLines={1}>
              {selected ? selected.name : allowNone ? 'Not tracked' : 'Choose an account'}
            </Text>
            <Text style={styles.fieldCaption} numberOfLines={1}>
              {selectedMeta ? selectedMeta.label : 'Cash, bank, card or UPI'}
            </Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </Pressable>

        {/* ----- the open list: grouped by kind, vertical, one tap picks and closes ----- */}
        {open ? (
          <View style={styles.list}>
            {allowNone ? (
              <ListRow
                icon="remove-circle-outline"
                title="None"
                caption="Don't track an account"
                right={value === null ? check : undefined}
                chevron={false}
                first
                onPress={() => pick(null)}
                accessibilityLabel="None, don't track an account"
              />
            ) : null}
            {sections.map((kind, sectionIndex) => {
              const meta = ACCOUNT_TYPE_META[kind];
              const items = ofType(kind);
              return (
                <Fragment key={kind}>
                  <View style={[styles.section, !allowNone && sectionIndex === 0 && styles.sectionFirst]}>
                    <Ionicons name={meta.icon} size={13} color={meta.color} />
                    <Text style={styles.sectionText}>{TYPE_COPY[kind].section}</Text>
                  </View>
                  {items.map((account, index) => (
                    <ListRow
                      key={account.id}
                      icon={meta.icon}
                      color={meta.color}
                      title={account.name}
                      first={index === 0}
                      right={account.id === value ? check : undefined}
                      chevron={false}
                      onPress={() => pick(account.id)}
                    />
                  ))}
                  {kind === 'cash' && items.length === 0 ? (
                    <ListRow
                      icon={meta.icon}
                      color={meta.color}
                      title={creatingCash ? 'Adding Cash…' : 'Cash'}
                      caption="Start tracking cash in hand"
                      first
                      chevron={false}
                      onPress={creatingCash ? undefined : () => void createCash()}
                    />
                  ) : null}
                </Fragment>
              );
            })}

            {/* Every kind is reachable: wrapping chips, never a sideways scroll. */}
            <View style={styles.adds}>
              {addKinds.map((kind) => (
                <Pressable
                  key={kind}
                  onPress={() => {
                    setOpen(false);
                    navigation.navigate('AddEditAccount', { type: kind });
                  }}
                  style={({ pressed }) => [styles.addChip, pressed && styles.pressed]}
                  hitSlop={{ top: 4, bottom: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${TYPE_COPY[kind].add}`}
                >
                  <Ionicons name="add" size={14} color={colors.textMuted} />
                  <Text style={styles.addText}>{TYPE_COPY[kind].add}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.md },
  // A white card like the amount/category block above it; the list unfolds INSIDE it.
  box: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.surface,
    paddingHorizontal: spacing.md,
    ...shadow.card,
  },
  boxError: { borderColor: colors.danger },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 4,
    minHeight: 56,
    paddingVertical: spacing.sm,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
  },
  pressed: { backgroundColor: colors.pressed },
  fieldBody: { flex: 1 },
  fieldValue: { ...type.listTitle, color: colors.text },
  placeholder: { color: colors.textMuted },
  fieldCaption: { ...type.rowCaption, color: colors.textMuted, marginTop: 2 },
  list: { borderTopWidth: 1, borderTopColor: colors.divider, paddingBottom: spacing.sm },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  sectionFirst: { marginTop: spacing.sm },
  sectionText: { fontSize: typography.small, fontWeight: '700', color: colors.textMuted },
  adds: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 8, marginTop: spacing.md },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: radius.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
  },
  addText: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted },
  error: { color: colors.danger, fontSize: typography.small, marginTop: spacing.xs },
});
