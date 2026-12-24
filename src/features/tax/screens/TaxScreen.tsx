import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useDialog } from '@/components/dialog';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import { useToast } from '@/components/toast';
import { updateExpense } from '@/features/expenses/expensesSlice';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, spacing, tints, typography } from '@/theme';
import { formatCurrency, formatDateShort, todayISO } from '@/utils/format';
import { sumMoney } from '@/utils/money';
import { useT } from '@/i18n';
import { selectTaxSummary } from '../selectors';
import { financialYear, shiftFinancialYear, type SectionSummary, type TaxSection } from '../tax';

type Props = NativeStackScreenProps<RootStackParamList, 'Tax'>;

const SECTION_ICON = {
  '80C': 'shield-checkmark-outline',
  '80D': 'medkit-outline',
  '80CCD1B': 'umbrella-outline',
} as const;

/**
 * Tax saving by financial year (lesson 48): how much more can still lower tax
 * on top, each section filled towards its limit with the entries in it, and
 * untagged entries that look tax-saving with a one-tap Tag. The year moves
 * with arrows; the numbers come from taxSummary through selectTaxSummary.
 */
export function TaxScreen({ navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();
  const loading = useAppSelector(selectExpensesLoading);
  const [yearStart, setYearStart] = useState(() => financialYear(today).start);
  const summary = useAppSelector((state) => selectTaxSummary(state, yearStart, today));
  const isCurrent = yearStart === financialYear(today).start;
  const room = sumMoney(summary.sections.map((section) => section.room));

  // Tagging changes only that one field of the entry; the live list brings the new total back (lesson 23).
  async function tag(id: string, title: string, section: TaxSection) {
    try {
      await dispatch(updateExpense({ id, changes: { taxSection: section } })).unwrap();
      toast.show({ title: t.tax.tagged, detail: `${title} · ${t.tax.sections[section]}` });
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  const header = (
    <View style={styles.switcher}>
      <Pressable
        onPress={() => setYearStart(shiftFinancialYear(summary.year, -1).start)}
        style={styles.arrow}
        accessibilityRole="button"
        accessibilityLabel={t.tax.previous}
      >
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.yearName}>{t.tax.year(summary.year.label)}</Text>
      <Pressable
        onPress={() => setYearStart(shiftFinancialYear(summary.year, 1).start)}
        disabled={isCurrent}
        style={[styles.arrow, isCurrent && styles.arrowDisabled]}
        accessibilityRole="button"
        accessibilityLabel={t.tax.next}
        accessibilityState={{ disabled: isCurrent }}
      >
        <Ionicons name="chevron-forward" size={20} color={colors.text} />
      </Pressable>
    </View>
  );

  if (loading) {
    return (
      <Screen scroll edges={['bottom']}>
        {header}
        <SkeletonHero />
        <SkeletonRows count={3} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      {header}

      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.tax.heroLabel}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(room)}
        </Text>
        <Text style={styles.heroMeta}>
          {summary.daysLeft !== null ? t.tax.heroMeta(summary.daysLeft) : t.tax.heroPast}
        </Text>
      </PrimaryGradient>

      {summary.sections.map((section) => (
        <SectionCard
          key={section.section}
          section={section}
          onOpen={(id) => navigation.navigate('AddEditExpense', { expenseId: id })}
        />
      ))}

      {summary.suggestions.length > 0 ? (
        <Card title={t.tax.suggestTitle} tone="warning">
          <Text style={styles.hint}>{t.tax.suggestIntro}</Text>
          {summary.suggestions.map(({ transaction, section }, index) => (
            <ListRow
              key={transaction.id}
              first={index === 0}
              icon={SECTION_ICON[section]}
              color={tints.sand.text}
              tint={tints.sand.fill}
              title={transaction.title}
              caption={`${formatCurrency(transaction.amount)} · ${formatDateShort(transaction.date, today)}`}
              right={
                <Button
                  title={t.tax.tag(t.tax.sections[section])}
                  size="xs"
                  variant="secondary"
                  onPress={() => void tag(transaction.id, transaction.title, section)}
                />
              }
            />
          ))}
        </Card>
      ) : null}

      <Text style={styles.note}>{t.tax.regimeNote}</Text>
    </Screen>
  );
}

function SectionCard({ section, onOpen }: { section: SectionSummary; onOpen: (id: string) => void }) {
  const t = useT();
  const today = todayISO();
  const full = section.room === 0;
  return (
    <Card title={t.tax.sections[section.section]} tone={full ? 'success' : 'warning'}>
      <Text style={styles.sectionHint}>{t.tax.sectionHint[section.section]}</Text>
      <View style={styles.sectionTop}>
        <Text style={styles.sectionValue}>
          {t.tax.of(formatCurrency(section.total), formatCurrency(section.limit))}
        </Text>
        <Text style={[styles.sectionRoom, full && styles.sectionFull]}>
          {full ? t.tax.full : t.tax.room(formatCurrency(section.room))}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${section.percent}%` }, full && styles.fillFull]} />
      </View>
      {section.entries.length === 0 ? (
        <Text style={styles.hint}>{t.tax.noEntries}</Text>
      ) : (
        section.entries.map((item, index) => (
          <ListRow
            key={item.id}
            first={index === 0}
            icon="receipt-outline"
            color={colors.textMuted}
            title={item.title}
            caption={formatDateShort(item.date, today)}
            value={formatCurrency(item.amount)}
            onPress={() => onOpen(item.id)}
          />
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
  yearName: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.35 },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  sectionHint: { fontSize: typography.small, color: colors.textMuted, marginBottom: spacing.sm },
  sectionTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
  sectionValue: { fontSize: typography.body, fontWeight: '800', color: colors.text, flexShrink: 1 },
  sectionRoom: { fontSize: typography.small, fontWeight: '700', color: tints.sand.text },
  sectionFull: { color: tints.mint.text },
  track: {
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    overflow: 'hidden',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.warning },
  fillFull: { backgroundColor: colors.primaryLight },
  hint: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginBottom: spacing.xs },
  note: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18, marginTop: spacing.sm },
});
