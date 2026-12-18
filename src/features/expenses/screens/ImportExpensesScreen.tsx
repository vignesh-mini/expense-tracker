import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { Screen } from '@/components/Screen';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { getCategoryMeta, selectCategoryMetaMap, selectCategoryOptions } from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { fonts, colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDate, formatMonth } from '@/utils/format';
import { importExpenses, selectExpenseItems, selectExpensesMutating } from '../expensesSlice';
import { parseExpenseNotes, planImport } from '../importParser';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportExpenses'>;

const EXAMPLE = `Month of December
Dec --> 5
Milk -- 69
Fruits -- 150 + 190
Total -- 409`;

/**
 * Paste -> preview -> import. The preview is recomputed on every keystroke
 * (the parser is pure and cheap), so the user sees mistakes before anything
 * is written. Nothing touches Firestore until the Import button.
 *
 * Re-importing is safe: rows that match an existing expense (same day, same
 * title) are REPLACED rather than added again, and the preview says which.
 */
export function ImportExpensesScreen({ navigation }: Props) {
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const mutating = useAppSelector(selectExpensesMutating);
  const existing = useAppSelector(selectExpenseItems);
  const options = useAppSelector(selectCategoryOptions);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const [text, setText] = useState('');
  // Lesson 21: notes never say which account paid, so the user picks one for the whole batch.
  // The parser stays pure (accountId: null); the account is stamped on at import time.
  const accounts = useAppSelector(selectAccounts);
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);

  // Stable identity: recomputed only when the category list changes, so the
  // parse below does not rerun for unrelated renders.
  const customHints = useMemo(
    () => options.filter((option) => option.custom).map((option) => ({ id: option.id, label: option.meta.label })),
    [options],
  );
  const result = useMemo(() => parseExpenseNotes(text, { customCategories: customHints }), [text, customHints]);
  const plan = useMemo(() => planImport(result.items, existing), [result.items, existing]);

  async function onImport() {
    try {
      const items = result.items.map((item) => ({ ...item, accountId }));
      const outcome = await dispatch(importExpenses(items)).unwrap();
      const where = result.month ? ` in ${formatMonth(result.month)}` : '';
      // Lesson 32: a success needs no OK tap. The toast floats above the list the user lands on.
      toast.show({
        title: 'Imported',
        detail: `${outcome.added.length} added, ${outcome.updated.length} replaced${where}`,
        icon: 'cloud-done-outline',
      });
      navigation.goBack();
    } catch (error) {
      void dialog.alert('Import failed', String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      <Card title="Paste your notes">
        <Text style={styles.hint}>
          {'One line per expense as "title -- amount", under a day header like "Dec --> 5".'}
        </Text>
        <Text style={styles.example}>{EXAMPLE}</Text>
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder="Paste here"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
          textAlignVertical="top"
          accessibilityLabel="Notes to import"
        />
      </Card>

      {/* No card title: the picker carries its own label, and "Account" above it said it twice (audit L12). */}
      <Card>
        <AccountPicker label="Every imported entry is paid from" value={accountId} onChange={setAccountId} allowNone />
      </Card>

      {text.trim() ? (
        <Card title="Preview">
          <Text style={styles.summary}>
            {plan.adds.length} new · {plan.updates.length} replace existing
            {result.month ? ` · ${formatMonth(result.month)}` : ''}
          </Text>
          <Text style={styles.summaryTotal}>{formatCurrency(result.total)} in total</Text>

          {result.warnings.map((warning, index) => (
            <Text key={index} style={styles.warning}>
              {warning}
            </Text>
          ))}

          {result.items.map((item, index) => {
            const meta = getCategoryMeta(metaMap, item.category);
            const replaces = plan.kinds[index] === 'replace';
            return (
              <View key={index} style={styles.row}>
                <View style={[styles.dot, { backgroundColor: meta.color }]} />
                <View style={styles.rowBody}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {meta.label} · {formatDate(item.date)}
                  </Text>
                </View>
                {replaces ? <Text style={styles.replaceTag}>replace</Text> : null}
                <Text style={styles.rowAmount}>{formatCurrency(item.amount)}</Text>
              </View>
            );
          })}

          <Text style={styles.footnote}>
            Categories are guesses. Tap any expense in the list afterwards to change it.
          </Text>
        </Card>
      ) : null}

      <Button
        title={result.items.length > 0 ? `Import ${result.items.length} expenses` : 'Import'}
        onPress={onImport}
        loading={mutating}
        disabled={result.items.length === 0}
        style={styles.importButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.sm },
  example: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.textMuted,
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  input: {
    minHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: typography.body,
    color: colors.text,
    backgroundColor: colors.background,
  },
  summary: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  summaryTotal: { fontSize: typography.small, color: colors.textMuted, marginTop: 2, marginBottom: spacing.sm },
  warning: {
    fontSize: typography.small,
    color: colors.warning,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  dot: { width: 10, height: 10, borderRadius: radius.full },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: typography.body, color: colors.text, fontWeight: '500' },
  rowMeta: { fontSize: typography.small, color: colors.textMuted, marginTop: 2 },
  replaceTag: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.primaryLight,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
  },
  rowAmount: { fontSize: typography.body, fontWeight: '600', color: colors.text },
  footnote: { fontSize: typography.small, color: colors.textMuted, marginTop: spacing.md },
  importButton: { marginTop: spacing.sm },
});
