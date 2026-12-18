import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { FieldLabel } from '@/components/FieldLabel';
import { Gradient } from '@/components/Gradient';
import { colors, radius, spacing, typography } from '@/theme';
import { selectAccounts } from '../accountsSlice';
import { isLiability } from '../selectors';
import { ACCOUNT_TYPE_META, type Account } from '../types';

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
   * Offer the "Credit cards" strip even when there are no cards yet (its only chip is then
   * "Add credit card"). Income forms pass false: money is rarely RECEIVED into a card, so the
   * strip only appears there if a card already exists (release audit L12).
   */
  showCards?: boolean;
}

/**
 * Two horizontal strips of chips: the accounts that HOLD money (cash, bank,
 * wallet) and, underneath, the credit cards, which hold money you OWE. One
 * mixed row hid the difference, and "Paid from: card" is the choice people
 * most often forget to make. Each strip ends with an add chip, so the
 * first-time user is never stuck on a form asking for something they have
 * not created; the cards' chip opens the account form on the Credit card
 * tile (a route param, lesson 28).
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
  const accounts = useAppSelector(selectAccounts).filter((account) => account.id !== exclude);
  const holdings = accounts.filter((account) => !isLiability(account));
  const cards = accounts.filter(isLiability);
  // An existing card is always offered (a refund can land on one); the empty strip is opt-out.
  const cardsStrip = cards.length > 0 || showCards;

  const chip = (account: Account) => {
    const meta = ACCOUNT_TYPE_META[account.type];
    return (
      <Chip
        key={account.id}
        label={account.name}
        icon={meta.icon}
        color={meta.color}
        selected={value === account.id}
        onPress={() => onChange(account.id)}
      />
    );
  };

  return (
    <View style={styles.wrapper}>
      <FieldLabel text={label} icon="wallet-outline" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {allowNone ? (
          <Chip label="None" icon="remove-circle-outline" selected={value === null} onPress={() => onChange(null)} />
        ) : null}
        {holdings.map(chip)}
        <Chip label="Add" icon="add" selected={false} onPress={() => navigation.navigate('AddEditAccount')} dashed />
      </ScrollView>

      {cardsStrip ? (
        <>
          <View style={styles.subLabel}>
            <Ionicons name="card-outline" size={13} color={ACCOUNT_TYPE_META.card.color} />
            <Text style={styles.subLabelText}>Credit cards</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {cards.map(chip)}
            <Chip
              label={cards.length === 0 ? 'Add credit card' : 'Add card'}
              icon="add"
              selected={false}
              onPress={() => navigation.navigate('AddEditAccount', { type: 'card' })}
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
