import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { TextInput } from '@/components/TextInput';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing, tints, typography } from '@/theme';
import { formatCurrency, formatDateShort, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { addExpense, selectExpensesMutating } from '../expensesSlice';
import { parseQuickAdd } from '../quickAdd';
import { selectAllTransactions, selectCustomCategoryHints } from '../selectors';

/**
 * Quick add on Home (lesson 51): type "tea 20 cash", see what the app
 * understood, tap Save. Edit opens the full form with the same values, for a
 * split, a goal or a note. Nothing is saved until Save is tapped.
 */
export function QuickAddBar() {
  const t = useT();
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const today = todayISO();
  const accounts = useAppSelector(selectAccounts);
  const transactions = useAppSelector(selectAllTransactions);
  const customHints = useAppSelector(selectCustomCategoryHints);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const saving = useAppSelector(selectExpensesMutating);
  const [text, setText] = useState('');

  const parsed = text.trim() ? parseQuickAdd(text, { accounts, transactions, customHints, today }) : null;
  // No account in the line: the first one, the same default as the full form.
  const accountId = parsed ? (parsed.accountId ?? accounts[0]?.id ?? null) : null;
  const meta = parsed ? getCategoryMeta(metaMap, parsed.category) : null;
  const accountName = accountId ? accounts.find((item) => item.id === accountId)?.name : undefined;
  const draft =
    parsed && meta
      ? {
          kind: parsed.kind,
          // An empty name takes the category's, as the form does.
          title: parsed.title || meta.label,
          amount: parsed.amount,
          category: parsed.category,
          accountId,
          toAccountId: null,
          date: parsed.date,
          note: '',
          smsRef: null,
          smsPayee: null,
        }
      : null;

  async function save() {
    if (!draft) return;
    try {
      await dispatch(addExpense({ ...draft, recurringId: null, loanId: null, goalId: null })).unwrap();
      toast.show({ title: t.quickAdd.added, detail: `${draft.title} · ${formatCurrency(draft.amount)}` });
      setText(''); // cleared in the same event as the save
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.inputRow}>
        <Ionicons name="flash-outline" size={18} color={colors.primaryLight} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => void save()}
          submitBehavior="blurAndSubmit"
          returnKeyType="done"
          placeholder={t.quickAdd.placeholder}
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          accessibilityLabel={t.quickAdd.label}
        />
      </View>
      {text.trim() ? (
        draft && meta ? (
          <>
            <Text style={styles.preview} numberOfLines={2}>
              {[
                t.kinds[draft.kind],
                formatCurrency(draft.amount),
                draft.title,
                meta.label,
                accountName ?? t.quickAdd.noAccount,
                formatDateShort(draft.date, today),
              ].join(' · ')}
            </Text>
            <View style={styles.actions}>
              <Button
                title={t.common.edit}
                size="xs"
                variant="ghost"
                onPress={() => {
                  setText('');
                  navigation.navigate('AddEditExpense', { quick: draft });
                }}
              />
              <Button
                title={t.common.save}
                size="xs"
                icon="checkmark"
                iconPosition="left"
                onPress={() => void save()}
                loading={saving}
              />
            </View>
          </>
        ) : (
          <Text style={styles.hint}>{t.quickAdd.noAmount}</Text>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: 14,
    ...shadow.card,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, fontSize: typography.body, color: colors.text },
  preview: { fontSize: typography.small, fontWeight: '600', color: tints.mint.text, marginTop: 2 },
  hint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.xs },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginVertical: spacing.xs },
});
