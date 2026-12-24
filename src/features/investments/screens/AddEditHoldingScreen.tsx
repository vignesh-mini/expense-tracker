import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Checkbox } from '@/components/Checkbox';
import { useDialog } from '@/components/dialog';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { useToast } from '@/components/toast';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import type { RootStackParamList } from '@/navigation/types';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { colors, radius, spacing, typography } from '@/theme';
import { formatCurrency, formatDate, formatSignedCurrency, sanitizeAmountInput, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { addHolding, deleteHolding, selectHoldingsSaving, updateHolding } from '../investmentsSlice';
import { selectHoldingById, selectHoldingSummaries } from '../selectors';
import { HOLDING_TYPES, HOLDING_TYPE_META, type HoldingInput, type HoldingType } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditHolding'>;

/**
 * One investment (lesson 54): its name, type, what was in it before tracking
 * and what it is worth now. Editing also shows what went in and came out (the
 * tagged entries) and the gain, with "Add money" for the next SIP. Typing a new
 * value stamps today as its date, which is what "update the value" means.
 */
export function AddEditHoldingScreen({ route, navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const holdingId = route.params?.holdingId;
  const existing = useAppSelector((state) => (holdingId ? selectHoldingById(state, holdingId) : undefined));
  const summary = useAppSelector((state) =>
    holdingId ? selectHoldingSummaries(state, today).find((item) => item.holding.id === holdingId) : undefined,
  );
  const saving = useAppSelector(selectHoldingsSaving);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<HoldingType>(existing?.type ?? 'mutualFund');
  const [starting, setStarting] = useState(existing?.startingInvested ? String(existing.startingInvested) : '');
  const [value, setValue] = useState(existing ? String(existing.currentValue) : '');
  const [closed, setClosed] = useState(existing?.closed ?? false);
  const [errors, setErrors] = useState<{ name?: string; value?: string }>({});

  const releaseGuard = useUnsavedDraft({ name, type, starting, value, closed }, 'holding');
  const openEntry = useCallback((id: string) => navigation.navigate('AddEditExpense', { expenseId: id }), [navigation]);

  function validate(): HoldingInput | null {
    const next: typeof errors = {};
    if (!name.trim()) next.name = t.investments.nameMissing;
    if (!value.trim() || Number.isNaN(Number(value))) next.value = t.investments.valueMissing;
    setErrors(next);
    if (Object.keys(next).length > 0) return null;
    const currentValue = Math.round(Number(value) * 100) / 100;
    return {
      name: name.trim(),
      type,
      startingInvested: Math.round((Number(starting) || 0) * 100) / 100,
      currentValue,
      // A changed value is today's value; an unchanged one keeps the date it was typed.
      valueDate: existing && existing.currentValue === currentValue && existing.valueDate ? existing.valueDate : today,
      note: existing?.note ?? '',
      closed,
    };
  }

  async function onSave() {
    const input = validate();
    if (!input) return;
    try {
      if (holdingId) await dispatch(updateHolding({ id: holdingId, changes: input })).unwrap();
      else await dispatch(addHolding(input)).unwrap();
      releaseGuard();
      toast.show({ title: t.investments.saved, detail: input.name });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!holdingId) return;
    const confirmed = await dialog.confirm({
      title: t.investments.deleteTitle,
      message: t.investments.deleteMessage,
      confirmLabel: t.common.delete,
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteHolding(holdingId)).unwrap();
      releaseGuard();
      toast.show({ title: t.common.deleted, detail: existing?.name, icon: 'trash-outline', tint: 'peach' });
      navigation.goBack();
    } catch (error) {
      void dialog.alert(t.common.couldNotDelete, String(error), { tone: 'danger' });
    }
  }

  return (
    <Screen scroll edges={['bottom']}>
      {summary ? (
        <Card>
          <Row label={t.investments.invested} value={formatCurrency(summary.invested)} />
          {summary.withdrawn > 0 ? (
            <Row label={t.investments.withdrawn} value={formatCurrency(summary.withdrawn)} />
          ) : null}
          <Row
            label={t.investments.gain}
            value={
              formatSignedCurrency(summary.gain, summary.gain < 0 ? 'out' : 'in') +
              (summary.gainPercent !== null ? t.investments.percent(summary.gainPercent) : '')
            }
            tone={summary.gain < 0 ? 'danger' : 'in'}
          />
          {summary.holding.valueDate ? (
            <Text style={[styles.hint, summary.stale && styles.stale]}>
              {t.investments.valueAsOf(formatDate(summary.holding.valueDate))}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <TextField
        label={t.investments.name}
        labelIcon="pricetag-outline"
        value={name}
        onChangeText={setName}
        error={errors.name}
        placeholder={t.investments.namePlaceholder}
        autoFocus={!holdingId}
      />

      <Text style={styles.label}>{t.investments.type}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.types}
        style={styles.typesWrap}
      >
        {HOLDING_TYPES.map((key) => {
          const selected = key === type;
          const meta = HOLDING_TYPE_META[key];
          return (
            <Pressable
              key={key}
              onPress={() => setType(key)}
              style={[styles.typeChip, selected && styles.typeChipOn]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <Ionicons name={meta.icon} size={16} color={selected ? colors.white : meta.color} />
              <Text style={[styles.typeText, selected && styles.typeTextOn]}>{t.investments.types[key]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <TextField
        label={t.investments.value}
        labelIcon="cash-outline"
        value={value}
        onChangeText={(text) => setValue(sanitizeAmountInput(text))}
        error={errors.value}
        keyboardType="decimal-pad"
        placeholder="0"
      />
      <Text style={styles.hint}>{t.investments.valueHint}</Text>

      <TextField
        label={t.investments.starting}
        labelIcon="wallet-outline"
        value={starting}
        onChangeText={(text) => setStarting(sanitizeAmountInput(text))}
        keyboardType="decimal-pad"
        placeholder="0"
      />
      <Text style={styles.hint}>{t.investments.startingHint}</Text>

      {holdingId ? (
        <View style={styles.checkRow}>
          <Checkbox checked={closed} onChange={setClosed} label={t.investments.closed} />
        </View>
      ) : null}

      <View style={styles.footer}>
        <Button
          title={holdingId ? t.common.saveChanges : t.investments.add}
          icon={holdingId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={saving}
        />
        {holdingId ? (
          <View style={styles.extras}>
            <Button
              title={t.investments.addMoney}
              size="sm"
              variant="secondary"
              icon="add"
              iconPosition="left"
              onPress={() => navigation.navigate('AddEditExpense', { holdingId })}
            />
            <Button
              title={t.common.delete}
              size="sm"
              variant="danger"
              icon="trash-outline"
              iconPosition="left"
              onPress={onDelete}
              disabled={saving}
            />
          </View>
        ) : null}
      </View>

      {summary ? (
        <Card title={t.investments.entries} style={styles.entries}>
          {summary.entries.length === 0 ? (
            <Text style={styles.hint}>{t.investments.noEntries}</Text>
          ) : (
            <View style={styles.list}>
              {summary.entries.map((item) => (
                <ExpenseItem key={item.id} expense={item} onPress={openEntry} />
              ))}
            </View>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'in' | 'danger' }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, tone === 'in' && styles.rowIn, tone === 'danger' && styles.rowDanger]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: typography.small, fontWeight: '600', color: colors.textMuted, marginBottom: spacing.sm },
  typesWrap: { flexGrow: 0, marginBottom: spacing.lg },
  types: { gap: spacing.sm },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  typeChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  typeText: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  typeTextOn: { color: colors.white },
  hint: {
    fontSize: typography.small,
    color: colors.textMuted,
    marginTop: -spacing.sm,
    marginBottom: spacing.lg,
    lineHeight: 18,
  },
  stale: { color: colors.danger, fontWeight: '700' },
  checkRow: { marginBottom: spacing.md },
  footer: { paddingTop: spacing.md, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  entries: { marginTop: spacing.lg },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xs + 2 },
  rowLabel: { flex: 1, fontSize: typography.small, color: colors.textMuted },
  rowValue: { fontSize: typography.body, fontWeight: '700', color: colors.text },
  rowIn: { color: colors.primaryLight },
  rowDanger: { color: colors.danger },
});
