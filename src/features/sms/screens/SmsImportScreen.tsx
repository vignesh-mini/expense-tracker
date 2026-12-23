import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { TextInput } from '@/components/TextInput';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { selectCategoryOptions } from '@/features/categories/selectors';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { selectPersonBalances } from '@/features/splits/selectors';
import { useT } from '@/i18n';
import type { RootStackParamList } from '@/navigation/types';
import { colors, fonts, radius, shadow, spacing, tints, type } from '@/theme';
import { formatCurrency, formatDate, todayISO } from '@/utils/format';
import { draftFromSms, findDuplicate, matchAccount, matchPerson } from '../smsDraft';
import { parseSms, splitMessages } from '../smsParser';

type Props = NativeStackScreenProps<RootStackParamList, 'SmsImport'>;

/**
 * Add from bank SMS, phase A (lesson 40): paste one or more messages, get one
 * card per message with an entry READY to check. Nothing is saved here: "Check
 * & add" opens the ordinary Add form prefilled, and the user saves from there.
 *
 * Everything on this screen is derived from the pasted text and the store,
 * so after a save the card turns into "Already added" by itself (the saved
 * entry carries the bank's reference, `smsRef`).
 *
 * The pasted text is never stored or sent anywhere. Phase B will feed the
 * same parser from the phone's inbox instead of the clipboard.
 */
export function SmsImportScreen({ navigation }: Props) {
  const t = useT();
  const [text, setText] = useState('');
  const accounts = useAppSelector(selectAccounts);
  const transactions = useAppSelector(selectAllTransactions);
  const people = useAppSelector(selectPersonBalances);
  const options = useAppSelector(selectCategoryOptions);
  const customHints = useMemo(
    () => options.filter((option) => option.custom).map((option) => ({ id: option.id, label: option.meta.label })),
    [options],
  );
  const accountNames = useMemo(() => new Map(accounts.map((item) => [item.id, item.name])), [accounts]);

  const today = todayISO();
  const rows = useMemo(
    () =>
      splitMessages(text).map((message) => {
        const parsed = parseSms(message);
        // A top-level `kind` lets TypeScript narrow each row in the render below.
        if (!parsed.ok) return { kind: 'skip', message, reason: parsed.reason } as const;
        const { sms } = parsed;
        const draft = draftFromSms(sms, { accounts, transactions, customHints, received: today });
        const duplicate = findDuplicate(draft, transactions);
        return {
          kind: 'entry',
          sms,
          draft,
          sameId: duplicate.kind === 'same' ? duplicate.id : null,
          maybe: duplicate.kind === 'maybe',
          // The SMS named an account the user has not linked yet.
          unlinked: sms.digits && !matchAccount(accounts, sms.digits, sms.isCard) ? sms.digits : null,
          person: sms.type === 'income' ? matchPerson(people, sms.merchant) : null,
        } as const;
      }),
    [text, accounts, transactions, customHints, people, today],
  );

  return (
    <Screen scroll edges={['bottom']}>
      <Text style={styles.intro}>{t.sms.intro}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t.sms.placeholder}
        placeholderTextColor={colors.textMuted}
        multiline
        style={styles.input}
        textAlignVertical="top"
        autoCorrect={false}
        accessibilityLabel={t.sms.placeholder}
      />
      <View style={styles.privacy}>
        <Ionicons name="lock-closed-outline" size={14} color={colors.textMuted} />
        <Text style={styles.privacyText}>{t.sms.privacy}</Text>
        {text ? <Button title={t.sms.clear} size="xs" variant="ghost" onPress={() => setText('')} /> : null}
      </View>

      {rows.map((row, index) => {
        if (row.kind === 'skip') {
          return (
            <View key={index} style={[styles.card, styles.skipped]}>
              <Ionicons name="remove-circle-outline" size={18} color={colors.textMuted} />
              <Text style={styles.skippedText} numberOfLines={2}>
                {t.sms.skipped[row.reason]} · {row.message}
              </Text>
            </View>
          );
        }
        const { sms, draft, sameId } = row;
        const accountName = draft.accountId ? accountNames.get(draft.accountId) : null;
        const toName = draft.toAccountId ? accountNames.get(draft.toAccountId) : null;
        const added = sameId !== null;
        const { person } = row;
        return (
          <View key={index} style={[styles.card, added && styles.cardDone]}>
            <View style={styles.top}>
              <Text
                style={[
                  styles.badge,
                  { backgroundColor: tints[TYPE_TINT[sms.type]].fill, color: tints[TYPE_TINT[sms.type]].text },
                ]}
              >
                {t.sms.types[sms.type]}
              </Text>
              <Text style={styles.amount}>{formatCurrency(sms.amount)}</Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {draft.title || sms.upiId || t.sms.noPayee}
            </Text>
            <Text style={styles.meta} numberOfLines={2}>
              {[
                accountName ?? (sms.digits ? `••${sms.digits}` : t.sms.noAccount),
                toName ? `→ ${toName}` : null,
                formatDate(draft.date),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {row.unlinked ? (
              <View style={styles.warn}>
                <Text style={styles.warnText}>{t.sms.unlinked(row.unlinked)}</Text>
                <Button
                  title={t.sms.linkAccount}
                  size="xs"
                  variant="ghost"
                  onPress={() => navigation.navigate('Accounts')}
                />
              </View>
            ) : null}

            <View style={styles.actions}>
              {added ? (
                <>
                  <Text style={styles.done}>✓ {t.sms.alreadyAdded}</Text>
                  <Button
                    title={t.sms.open}
                    size="xs"
                    variant="ghost"
                    onPress={() => sameId && navigation.navigate('AddEditExpense', { expenseId: sameId })}
                  />
                </>
              ) : (
                <>
                  {row.maybe ? <Text style={styles.maybe}>{t.sms.maybeAdded}</Text> : null}
                  {person ? (
                    <Button
                      title={t.sms.paidBack(person.name)}
                      size="xs"
                      variant="secondary"
                      icon="people-outline"
                      onPress={() =>
                        navigation.navigate('SettleUp', {
                          personKey: person.key,
                          prefill: {
                            amount: draft.amount,
                            accountId: draft.accountId,
                            date: draft.date,
                            smsRef: draft.smsRef,
                          },
                        })
                      }
                    />
                  ) : null}
                  <Button
                    title={row.maybe ? t.sms.addAnyway : t.sms.checkAndAdd}
                    size="xs"
                    icon="create-outline"
                    onPress={() => navigation.navigate('AddEditExpense', { sms: draft })}
                  />
                </>
              )}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

/** Each kind of SMS in the tint its entry will wear: peach out, mint in, lavender for transfers. */
const TYPE_TINT = {
  expense: 'peach',
  income: 'mint',
  refund: 'mint',
  cardBill: 'lavender',
  cardPayment: 'lavender',
  atm: 'lavender',
} as const;

const styles = StyleSheet.create({
  intro: { ...type.caption, color: colors.textMuted, marginBottom: spacing.sm },
  input: {
    minHeight: 120,
    maxHeight: 240,
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    color: colors.text,
    fontFamily: fonts.mono,
    fontSize: 13,
  },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginVertical: spacing.sm },
  privacyText: { ...type.caption, color: colors.textMuted, flex: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    gap: 4,
    ...shadow.card,
  },
  cardDone: { opacity: 0.7 },
  skipped: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.background },
  skippedText: { ...type.caption, color: colors.textMuted, flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: {
    ...type.caption,
    fontWeight: '700',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  amount: { ...type.listAmount, color: colors.text },
  title: { ...type.listTitle, color: colors.text },
  meta: { ...type.rowCaption, color: colors.textMuted },
  warn: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  warnText: { ...type.caption, color: tints.sand.text, flex: 1 },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  done: { ...type.caption, color: tints.mint.text, fontWeight: '700', flex: 1 },
  maybe: { ...type.caption, color: tints.sand.text, flex: 1 },
});
