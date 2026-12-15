import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { SectionList, StyleSheet, View, type SectionListData } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { IconTile } from '@/components/IconTile';
import { Screen } from '@/components/Screen';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { formatCurrency, formatDayHeading, formatMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { selectCategorySectionsInPeriod, type ExpenseSection } from '../selectors';
import type { Transaction } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'CategoryExpenses'>;
type SectionHeaderInfo = { section: SectionListData<Transaction, ExpenseSection> };

/** "2025-12" -> "December 2025"; "2025" -> "2025" */
const formatPeriod = (period: string) => (period.length === 7 ? formatMonth(period) : period);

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
  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => <ExpenseItem expense={item} onPress={openExpense} />,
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
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.summary}>
            <IconTile icon={meta.icon} color={meta.color} size={56} iconSize={28} />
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
            title={`No ${meta.label} expenses`}
            message={`Nothing in ${formatPeriod(period)} is filed under ${meta.label} any more.`}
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

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: spacing.xl },
  separator: { height: spacing.sm },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.soft,
  },
  summaryBody: { flex: 1 },
  summaryLabel: {
    color: colors.textMuted,
    fontSize: typography.small,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryTotal: { color: colors.text, fontSize: typography.title, fontWeight: '700', marginTop: 2 },
  summaryMeta: { color: colors.textMuted, fontSize: typography.small, marginTop: 2 },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  dayTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayTotal: { fontSize: typography.small, fontWeight: '600', color: colors.text },
});
