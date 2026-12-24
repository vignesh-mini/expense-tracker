import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { StyleSheet, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Text } from '@/components/Text';
import { useToast } from '@/components/toast';
import { selectAccounts, setCurrentBalances } from '@/features/accounts/accountsSlice';
import { selectAccountBalances } from '@/features/accounts/selectors';
import { useT } from '@/i18n';
import { colors, radius, shadow, spacing, tints, type } from '@/theme';
import { formatCurrency, formatDate } from '@/utils/format';
import type { SmsRow } from '../smsRows';

/** Each kind of SMS in the tint its entry will wear: peach out, mint in, lavender for transfers. */
const TYPE_TINT = {
  expense: 'peach',
  income: 'mint',
  refund: 'mint',
  cardBill: 'lavender',
  cardPayment: 'lavender',
  atm: 'lavender',
} as const;

/**
 * One bank SMS as a ready entry (lesson 40): what it is, how much, which
 * account it lands in, and the actions. A pasted SMS and one waiting on the
 * phone look the same; only the waiting one has Ignore (`onIgnore`).
 *
 * "Check & add" opens the ordinary Add form prefilled; this card never saves.
 */
export function SmsCard({ row, onIgnore }: { row: SmsRow; onIgnore?: () => void }) {
  const t = useT();
  const navigation = useNavigation();
  const accounts = useAppSelector(selectAccounts);
  const balances = useAppSelector(selectAccountBalances);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  if (row.kind === 'skip') {
    return (
      <View style={[styles.card, styles.skipped]}>
        <Ionicons name="remove-circle-outline" size={18} color={colors.textMuted} />
        <Text style={styles.skippedText} numberOfLines={2}>
          {t.sms.skipped[row.reason]} · {row.message}
        </Text>
        {onIgnore ? <Button title={t.sms.ignore} size="xs" variant="ghost" onPress={onIgnore} /> : null}
      </View>
    );
  }

  const { sms, draft, sameId, person } = row;
  const nameOf = (id: string | null) => (id ? accounts.find((item) => item.id === id)?.name : undefined);
  const tint = tints[TYPE_TINT[sms.type]];
  const smsId = row.id ?? undefined;
  const check = row.balance;

  // Phase C: move the opening balance by the difference, so the app shows the bank's number after
  // this SMS. The target is TODAY's balance + delta (setCurrentBalances works in today's terms).
  async function fixBalance() {
    if (!check) return;
    const name = nameOf(check.accountId) ?? '';
    const confirmed = await dialog.confirm({
      title: t.sms.fixTitle,
      message: t.sms.fixMessage(name, formatCurrency(check.bank)),
      confirmLabel: t.sms.fixBalance,
      icon: 'scale-outline',
    });
    if (!confirmed) return;
    const now = balances.find((item) => item.account.id === check.accountId)?.balance ?? 0;
    try {
      await dispatch(setCurrentBalances([{ id: check.accountId, balance: now + check.delta }])).unwrap();
      toast.show({ title: t.sms.balanceFixed, detail: name });
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  return (
    <View style={[styles.card, sameId && styles.cardDone]}>
      <View style={styles.top}>
        <Text style={[styles.badge, { backgroundColor: tint.fill, color: tint.text }]}>{t.sms.types[sms.type]}</Text>
        <Text style={styles.amount}>{formatCurrency(sms.amount)}</Text>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {draft.title || sms.upiId || t.sms.noPayee}
      </Text>
      <Text style={styles.meta} numberOfLines={2}>
        {[
          nameOf(draft.accountId) ?? (sms.digits ? `••${sms.digits}` : t.sms.noAccount),
          draft.toAccountId ? `→ ${nameOf(draft.toAccountId) ?? ''}` : null,
          formatDate(draft.date),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {row.unlinked ? (
        <View style={styles.warn}>
          <Text style={styles.warnText}>{t.sms.unlinked(row.unlinked)}</Text>
          <Button title={t.sms.linkAccount} size="xs" variant="ghost" onPress={() => navigation.navigate('Accounts')} />
        </View>
      ) : null}

      {check ? (
        <View style={styles.warn}>
          <Text style={styles.warnText}>
            {t.sms.balanceDiffers(formatCurrency(check.bank), formatCurrency(check.app))}
          </Text>
          <Button title={t.sms.fixBalance} size="xs" variant="ghost" onPress={() => void fixBalance()} />
        </View>
      ) : null}

      <View style={styles.actions}>
        {row.pairedWithBill && !sameId ? (
          <>
            <Text style={styles.maybe}>{t.sms.pairedWithBill}</Text>
            {onIgnore ? <Button title={t.sms.ignore} size="xs" variant="ghost" onPress={onIgnore} /> : null}
          </>
        ) : sameId ? (
          <>
            <Text style={styles.done}>✓ {t.sms.alreadyAdded}</Text>
            <Button
              title={t.sms.open}
              size="xs"
              variant="ghost"
              onPress={() => navigation.navigate('AddEditExpense', { expenseId: sameId })}
            />
          </>
        ) : (
          <>
            {row.maybe ? <Text style={styles.maybe}>{t.sms.maybeAdded}</Text> : null}
            {onIgnore ? <Button title={t.sms.ignore} size="xs" variant="ghost" onPress={onIgnore} /> : null}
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
                      smsId: row.id,
                    },
                  })
                }
              />
            ) : null}
            <Button
              title={row.maybe ? t.sms.addAnyway : t.sms.checkAndAdd}
              size="xs"
              icon="create-outline"
              onPress={() => navigation.navigate('AddEditExpense', { sms: draft, smsId })}
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
