import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { TextInput } from '@/components/TextInput';
import { useT } from '@/i18n';
import { colors, radius, shadow, spacing, tints, type } from '@/theme';
import { currencySymbol, formatCurrency, sanitizeAmountInput } from '@/utils/format';
import { round2, sumMoney } from '@/utils/money';
import { selectSplitPeopleNames } from '../selectors';
import { personKey, resolveShares, type ShareDraft } from '../split';

/**
 * The "Split with" card on the Add expense form (lesson 38).
 *
 * Starts EVEN: until an amount is typed, every person shows an equal part of
 * the bill (`resolveShares` with `custom` false), so adding Priya or changing
 * the bill re-splits by itself. Typing any amount switches to custom; "Split
 * equally" switches back. The leftover paisa stays with you.
 *
 * Names are typed, not accounts: the people you split with are not users of
 * the app. Names already used appear as chips, so "Arun" is one tap, and
 * `personKey` keeps " arun " and "Arun" the same person.
 */
export function SplitEditor({
  total,
  drafts,
  custom,
  onChange,
  error,
}: {
  /** the bill as typed so far (0 while empty) */
  total: number;
  drafts: ShareDraft[];
  custom: boolean;
  onChange: (drafts: ShareDraft[], custom: boolean) => void;
  error?: string;
}) {
  const t = useT();
  const known = useAppSelector(selectSplitPeopleNames);
  const shares = resolveShares(total, drafts, custom);
  const yours = round2(total - sumMoney(shares.map((share) => share.amount)));
  const taken = new Set(drafts.map((draft) => personKey(draft.name)));
  const suggestions = known.filter((name) => !taken.has(personKey(name))).slice(0, 6);

  const setName = (index: number, name: string) =>
    onChange(
      drafts.map((draft, i) => (i === index ? { ...draft, name } : draft)),
      custom,
    );
  // The first typed amount freezes everyone else's current even share, so nothing jumps.
  const setAmount = (index: number, text: string) =>
    onChange(
      drafts.map((draft, i) => ({
        name: draft.name,
        amount: i === index ? sanitizeAmountInput(text) : custom ? draft.amount : String(shares[i]?.amount ?? ''),
      })),
      true,
    );
  const remove = (index: number) =>
    onChange(
      drafts.filter((_, i) => i !== index),
      custom,
    );
  const add = (name = '') => onChange([...drafts, { name, amount: '' }], custom);

  return (
    <View style={[styles.card, error ? styles.cardError : null]}>
      <View style={styles.header}>
        <Ionicons name="people-outline" size={18} color={tints.mint.text} />
        <Text style={styles.title}>{t.splits.title}</Text>
        <Text style={[styles.yours, yours < 0 && styles.yoursBad]}>{t.splits.yourShare(formatCurrency(yours))}</Text>
      </View>

      {drafts.map((draft, index) => (
        <View key={index} style={styles.row}>
          <TextInput
            value={draft.name}
            onChangeText={(name) => setName(index, name)}
            placeholder={t.splits.namePlaceholder}
            placeholderTextColor={colors.textMuted}
            style={[styles.input, styles.name]}
            autoCapitalize="words"
            autoFocus={index === drafts.length - 1 && !draft.name}
            accessibilityLabel={t.splits.namePlaceholder}
          />
          <View style={styles.amountBox}>
            <Text style={styles.currency}>{currencySymbol()}</Text>
            <TextInput
              value={custom ? draft.amount : shares[index] ? String(shares[index].amount) : ''}
              onChangeText={(text) => setAmount(index, text)}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, styles.amount]}
              selectTextOnFocus
              accessibilityLabel={t.splits.shareOf(draft.name.trim())}
            />
          </View>
          <Pressable
            onPress={() => remove(index)}
            hitSlop={8}
            style={styles.remove}
            accessibilityRole="button"
            accessibilityLabel={t.splits.remove(draft.name.trim())}
          >
            <Ionicons name="close-circle" size={22} color={colors.textMuted} />
          </Pressable>
        </View>
      ))}

      {suggestions.length > 0 ? (
        <View style={styles.chips}>
          {suggestions.map((name) => (
            <Pressable
              key={name}
              onPress={() => add(name)}
              style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
              accessibilityRole="button"
              accessibilityLabel={`${t.splits.addPerson}: ${name}`}
            >
              <Ionicons name="add" size={14} color={tints.mint.text} />
              <Text style={styles.chipText}>{name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button title={t.splits.addPerson} size="xs" variant="ghost" icon="person-add-outline" onPress={() => add()} />
        {custom ? (
          <Button
            title={t.splits.splitEqually}
            size="xs"
            variant="ghost"
            icon="git-compare-outline"
            onPress={() => onChange(drafts, false)}
          />
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: spacing.sm + 4,
    marginBottom: spacing.md,
    gap: spacing.sm,
    ...shadow.card,
  },
  cardError: { borderColor: colors.danger },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...type.cardTitle, color: colors.text, flex: 1 },
  yours: { ...type.caption, color: tints.mint.text, fontWeight: '700' },
  yoursBad: { color: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { height: 40, padding: 0, color: colors.text, ...type.listTitle },
  name: {
    flex: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 104,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.divider,
  },
  currency: { ...type.caption, color: colors.textMuted, marginRight: 2 },
  amount: { flex: 1, textAlign: 'right' },
  remove: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs + 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: tints.mint.fill,
    minHeight: 32,
  },
  chipPressed: { opacity: 0.7 },
  chipText: { ...type.caption, color: tints.mint.text, fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { ...type.caption, color: colors.danger },
});
