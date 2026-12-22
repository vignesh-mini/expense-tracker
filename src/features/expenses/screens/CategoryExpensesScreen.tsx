import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { SectionList, StyleSheet, View, type SectionListData } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { IconTile } from '@/components/IconTile';
import { categoryFill } from '../categories';
import { Screen } from '@/components/Screen';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, type } from '@/theme';
import { formatCurrency, formatDate, formatDayHeading, formatMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { selectCategorySectionsInPeriod, type ExpenseSection } from '../selectors';
import type { Transaction } from '../types';
import { useT } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'CategoryExpenses'>;
type SectionHeaderInfo = { section: SectionListData<Transaction, ExpenseSection> };

/** "2025-12" -> "December 2025"; "2025" -> "2025" */
// "2025-12" a month, "2025-12-22" a day (the Expenses tab's Day view), "2025" a year.
const formatPeriod = (period: string) =>
  period.length === 7 ? formatMonth(period) : period.length === 10 ? formatDate(period) : period;

/**
 * The screen behind a dashboard "By category" row: every expense of ONE
 * category in ONE period, grouped by day, newest first.
 *
 * Nothing here is fetched. The dashboard already holds the whole list in
 * Redux, so this screen is a memoized selector over the same data plus two
 * route params. That is the payoff of "derive, don't store" (lesson 07): a
 * new view of the data is a new selector, not a new network call.
 *
 * The header title is the category's label, which lives in the category
 * registry (built-ins + the user's own), so the screen sets it from inside
 * with `navigation.setOptions` instead of the navigator guessing it.
 */
export function CategoryExpensesScreen({ navigation, route }: Props) {
  const t = useT();
  const { category, period } = route.params;
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const meta = getCategoryMeta(metaMap, category);
  const sections = useAppSelector((state) => selectCategorySectionsInPeriod(state, period, category));

  // Cheap one-liners over at most a few dozen sections: no selector needed.
  // A category is all one kind, so one of these is always 0; adding them covers income sources too.
  const total = sections.reduce((sum, section) => sum + section.total + section.income, 0);
  const count = sections.reduce((sum, section) => sum + section.data.length, 0);

  // useLayoutEffect, not useEffect: the title is set before the first frame
  // is painted, so the header never flashes the placeholder "Expenses".
  useLayoutEffect(() => {
    navigation.setOptions({ title: meta.label });
  }, [navigation, meta.label]);

  // Stable identity so memo(ExpenseItem) can skip unchanged rows (same idea as the list screen).
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );
  /**
   * Lesson 27: each day is ONE white card, built the same way as the Expenses
   * list (header = top, rows = white slices, the last slice rounds the bottom).
   * The caption drops the category (it is the screen) and the date (it is the
   * heading), and names the account instead.
   */
  const renderItem = useCallback(
    ({ item, index, section }: { item: Transaction; index: number; section: ExpenseSection }) => (
      <View style={[styles.slice, index === section.data.length - 1 && styles.sliceLast]}>
        <ExpenseItem expense={item} onPress={openExpense} variant="plain" showDate={false} showCategory={false} />
      </View>
    ),
    [openExpense],
  );
  const renderSectionHeader = useCallback(({ section }: SectionHeaderInfo) => <DayHeader section={section} />, []);

  return (
    // Under a stack header, so no 'top' edge; not above the tab bar, so 'bottom' stays.
    <Screen edges={['bottom']} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.summary}>
            <IconTile icon={meta.icon} color={meta.color} tint={categoryFill(meta)} size={52} iconSize={26} />
            <View style={styles.summaryBody}>
              <Text style={styles.summaryLabel}>{formatPeriod(period)}</Text>
              <Text style={styles.summaryTotal} numberOfLines={1} adjustsFontSizeToFit>
                {formatCurrency(total)}
              </Text>
              <Text style={styles.summaryMeta}>
                {count} {count === 1 ? 'entry' : 'entries'}
              </Text>
            </View>
          </View>
        }
        // Reachable after the user deletes the last one from the edit screen and comes back.
        ListEmptyComponent={
          <EmptyState
            icon={meta.icon}
            title={t.categoryExpenses.emptyTitle(meta.label)}
            message={t.categoryExpenses.emptyMessage(formatPeriod(period), meta.label)}
          />
        }
      />
    </Screen>
  );
}

/** "Today", "Yesterday" or "Wed, 10 Dec", with the day's subtotal on the right. */
function DayHeader({ section }: { section: ExpenseSection }) {
  return (
    <View style={styles.dayHeader}>
      <Text style={styles.dayTitle}>{formatDayHeading(section.date)}</Text>
      <Text style={styles.dayTotal}>{formatCurrency(section.total + section.income)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 18,
    marginBottom: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    ...shadow.card,
  },
  summaryBody: { flex: 1 },
  summaryLabel: { color: colors.textMuted, fontSize: 12.5, fontWeight: '700' },
  summaryTotal: { ...type.amountXL, color: colors.text, marginTop: 2 },
  summaryMeta: { ...type.caption, color: colors.textMuted, marginTop: 2 },
  // The top of a day's card (no shadow: a shadow per slice would show seams).
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.tile,
    borderTopRightRadius: radius.tile,
  },
  dayTitle: { fontSize: 13, fontWeight: '800', color: colors.text },
  dayTotal: { ...type.listAmount, fontSize: 13, color: colors.text },
  slice: { backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  sliceLast: { borderBottomLeftRadius: radius.tile, borderBottomRightRadius: radius.tile },
});
