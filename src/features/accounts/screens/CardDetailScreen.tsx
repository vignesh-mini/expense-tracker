import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, type, typography } from '@/theme';
import { formatCurrency, formatDate, formatDateShort, todayISO } from '@/utils/format';
import { useT } from '@/i18n';
import { billState } from '../components/billState';
import { selectAccountEntriesSince, selectCardCycles } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'CardDetail'>;

/**
 * One credit card (lesson 41): what is owed and the limit on the hero, the
 * last statement's bill with a Pay button, the open cycle, and every entry
 * since the statement. All of it comes from cardCycle.ts through
 * selectCardCycles; nothing here adds money up.
 */
export function CardDetailScreen({ route, navigation }: Props) {
  const t = useT();
  const { accountId } = route.params;
  const today = todayISO();
  const card = useAppSelector((state) => selectCardCycles(state, today).find((c) => c.account.id === accountId));
  // Before the statement day is set there is no cycle; the list then starts at today (empty).
  const from = card?.cycle?.start ?? today;
  const entries = useAppSelector((state) => selectAccountEntriesSince(state, accountId, from));

  useLayoutEffect(() => {
    navigation.setOptions({
      title: card?.account.name ?? t.nav.card,
      headerRight: () =>
        card ? (
          <Pressable
            onPress={() => navigation.navigate('AddEditAccount', { accountId })}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.headerAction}>{t.common.edit}</Text>
          </Pressable>
        ) : null,
    });
  }, [navigation, card, accountId, t]);

  const openEntry = useCallback((id: string) => navigation.navigate('AddEditExpense', { expenseId: id }), [navigation]);

  // Deleted (or turned into a bank account) from the edit screen while this one was underneath.
  if (!card) {
    return (
      <Screen edges={['bottom']}>
        <EmptyState icon="card-outline" title={t.cards.notFound} message={t.cards.notFoundMessage} />
      </Screen>
    );
  }

  const { bill, cycle, limit, owed } = card;
  const state = bill ? billState(t, bill) : null;
  const usedPercent = limit ? Math.round(limit.used * 100) : 0;

  return (
    <Screen scroll edges={['bottom']}>
      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.cards.owedNow}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(owed)}
        </Text>
        {limit ? (
          <>
            <Text style={styles.heroMeta}>
              {limit.available < 0
                ? t.cards.overLimit
                : `${t.cards.limitUsed(usedPercent)} · ${t.cards.available(formatCurrency(limit.available))}`}
              {` · ${t.cards.limitTitle} ${formatCurrency(limit.total)}`}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, usedPercent)}%` }]} />
            </View>
          </>
        ) : null}
      </PrimaryGradient>

      {!cycle ? (
        <Card>
          <Text style={styles.setUpTitle}>{t.cards.setUpTitle}</Text>
          <Text style={styles.hint}>{t.cards.setUpMessage}</Text>
          <Button
            title={t.cards.setUp}
            icon="calendar-outline"
            iconPosition="left"
            size="sm"
            onPress={() => navigation.navigate('AddEditAccount', { accountId })}
            style={styles.setUpButton}
          />
        </Card>
      ) : null}

      {bill && state ? (
        <Card
          title={t.cards.billTitle}
          tone={bill.status === 'overdue' ? 'danger' : bill.status === 'due' ? 'warning' : 'success'}
        >
          <View style={styles.billTop}>
            <Text style={styles.billValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(bill.remaining)}
            </Text>
            <View style={[styles.badge, { backgroundColor: tints[state.tint].fill }]}>
              <Text style={[styles.badgeText, { color: tints[state.tint].text }]}>{state.label}</Text>
            </View>
          </View>
          <Text style={styles.hint}>{t.cards.dueOn(formatDate(bill.dueDate))}</Text>
          <Text style={styles.hint}>
            {t.cards.statementLine(formatCurrency(bill.amount), formatDateShort(bill.statementDate))}
            {bill.paid > 0 ? ` · ${t.cards.paidSoFar(formatCurrency(bill.paid))}` : ''}
          </Text>
          {bill.remaining > 0 ? (
            <Button
              title={t.cards.payBill}
              icon="arrow-forward"
              iconPosition="left"
              size="sm"
              onPress={() => navigation.navigate('AddEditExpense', { payCardId: accountId, payAmount: bill.remaining })}
              style={styles.payButton}
            />
          ) : null}
        </Card>
      ) : null}

      {cycle ? (
        <Card title={t.cards.cycleTitle}>
          <Row label={`${formatDateShort(cycle.start)} – ${formatDateShort(cycle.end)}`} value="" />
          <Row label={t.cards.spent} value={formatCurrency(cycle.spent)} strong />
          <Text style={styles.hint}>
            {t.cards.nextBill} · {t.cards.closesIn(cycle.daysLeft)}
          </Text>
        </Card>
      ) : null}

      {cycle ? (
        <Card title={t.cards.entries(entries.length)}>
          {entries.length === 0 ? (
            <Text style={styles.hint}>{t.cards.noEntries}</Text>
          ) : (
            <View style={styles.list}>
              {entries.map((item) => (
                <ExpenseItem key={item.id} expense={item} onPress={openEntry} />
              ))}
            </View>
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? <Text style={[styles.rowValue, strong && styles.rowStrong]}>{value}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerAction: { color: colors.primaryLight, fontWeight: '600', fontSize: typography.body },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.white },
  setUpTitle: { ...type.cardTitle, color: colors.text, marginBottom: spacing.xs },
  setUpButton: { alignSelf: 'flex-start', marginTop: spacing.md },
  billTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  billValue: { flexShrink: 1, fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  badge: { borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  payButton: { alignSelf: 'flex-start', marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs + 2 },
  rowLabel: { flex: 1, fontSize: typography.small, color: colors.textMuted },
  rowValue: { fontSize: typography.body, color: colors.text, fontWeight: '500', textAlign: 'right' },
  rowStrong: { fontWeight: '800' },
  hint: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: 2 },
  list: { gap: spacing.sm },
});
