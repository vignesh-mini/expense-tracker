import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type SectionListData,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts } from '@/features/budgets/selectors';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, formatDayHeading, formatMonth, shiftMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { fetchExpenses, selectExpenseItems, selectExpensesError, selectExpensesStatus } from '../expensesSlice';
import { selectMonthSections, selectMonthTotal } from '../selectors';
import type { Expense } from '../types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * What the SectionList renders: the selector's day group plus two UI facts.
 * `count` is the real number of items even when `data` is emptied to
 * collapse the day; `expanded` drives the chevron.
 */
interface DaySection {
  date: string;
  total: number;
  count: number;
  expanded: boolean;
  data: Expense[];
}
type SectionHeaderInfo = { section: SectionListData<Expense, DaySection> };

/** How many of the newest days start open. The rest are one tap away. */
const OPEN_BY_DEFAULT = 2;

/**
 * The list is grouped BY DAY with a subtotal per day, and can page through
 * months. Grouping uses SectionList, FlatList's sibling that takes
 * `sections: { data: Item[] }[]` and renders a header before each group.
 *
 * Long months are kept short two ways (lesson 11):
 *   - days are COLLAPSIBLE: a collapsed day is a section with `data: []`, so
 *     SectionList draws only its header. No second list type needed.
 *   - a SEARCH box filters rows by title or category before grouping.
 */
export function ExpensesListScreen() {
  // Thanks to the global declaration in navigation/types.ts this is fully typed.
  const navigation = useNavigation();
  const dispatch = useAppDispatch();

  const status = useAppSelector(selectExpensesStatus);
  const error = useAppSelector(selectExpensesError);
  const hasAnyExpenses = useAppSelector((state) => selectExpenseItems(state).length > 0);
  const metaMap = useAppSelector(selectCategoryMetaMap);

  // Which month is shown. Local state, not Redux: no other screen needs it.
  const [month, setMonth] = useState(currentMonthKey);
  const daySections = useAppSelector((state) => selectMonthSections(state, month));
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const monthCount = daySections.reduce((count, section) => count + section.data.length, 0);
  const isCurrentMonth = month === currentMonthKey();

  // ----- view state: search text, per-day overrides, "all" mode -----
  const [query, setQuery] = useState('');
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [allMode, setAllMode] = useState<'expand' | 'collapse' | null>(null);

  // A new month starts fresh: newest days open, nothing searched.
  useEffect(() => {
    setOverrides({});
    setAllMode(null);
    setQuery('');
  }, [month]);

  // Fetch once when the screen first mounts for this user ('idle' resets on sign-out).
  useEffect(() => {
    if (status === 'idle') dispatch(fetchExpenses());
  }, [status, dispatch]);

  /**
   * Derive what to render from (selector output + view state). useMemo keeps
   * the section objects stable between renders so SectionList does not
   * re-measure every row on each keystroke elsewhere.
   */
  const sections = useMemo<DaySection[]>(() => {
    const needle = query.trim().toLowerCase();
    const searching = needle.length > 0;

    return daySections
      .map((section, index) => {
        const data = searching
          ? section.data.filter(
              (item) =>
                item.title.toLowerCase().includes(needle) ||
                getCategoryMeta(metaMap, item.category).label.toLowerCase().includes(needle),
            )
          : section.data;
        const total = searching ? data.reduce((sum, item) => sum + item.amount, 0) : section.total;
        // Precedence: a day the user tapped > Expand/Collapse all > the default.
        const expanded =
          searching || (overrides[section.date] ?? (allMode ? allMode === 'expand' : index < OPEN_BY_DEFAULT));
        return { date: section.date, total, count: data.length, expanded, data: expanded ? data : [] };
      })
      .filter((section) => section.count > 0);
  }, [daySections, query, overrides, allMode, metaMap]);

  const everythingOpen = sections.every((section) => section.expanded);

  const toggleAll = () => {
    setOverrides({});
    setAllMode(everythingOpen ? 'collapse' : 'expand');
  };

  const onRefresh = useCallback(() => {
    dispatch(fetchExpenses());
  }, [dispatch]);

  // useCallback keeps the SAME function identity between renders, which is
  // what lets memo(ExpenseItem) skip re-rendering unchanged rows.
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  const renderItem = useCallback(
    ({ item }: { item: Expense }) => <ExpenseItem expense={item} onPress={openExpense} />,
    [openExpense],
  );

  // A tapped day records an explicit override; the header knows its current state.
  const setDayExpanded = useCallback((date: string, expanded: boolean) => {
    setOverrides((current) => ({ ...current, [date]: expanded }));
  }, []);

  const renderSectionHeader = useCallback(
    ({ section }: SectionHeaderInfo) => (
      <DayHeader section={section} onPress={() => setDayExpanded(section.date, !section.expanded)} />
    ),
    [setDayExpanded],
  );

  const isFirstLoad = status === 'loading' && !hasAnyExpenses;
  const searching = query.trim().length > 0;

  return (
    // The tab navigator draws the header and the tab bar, so no safe-area edges here.
    <Screen edges={[]} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <PrimaryGradient style={styles.summary}>
              <View style={styles.summaryRow}>
                <NavArrow icon="chevron-back" label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
                <View style={styles.summaryCenter}>
                  <Text style={styles.summaryLabel}>{formatMonth(month)}</Text>
                  <Text style={styles.summaryTotal} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCurrency(monthTotal)}
                  </Text>
                  <Text style={styles.summaryMeta}>
                    {monthCount} {monthCount === 1 ? 'expense' : 'expenses'}
                  </Text>
                </View>
                <NavArrow icon="chevron-forward" label="Next month" onPress={() => setMonth(shiftMonth(month, 1))} />
              </View>
              {!isCurrentMonth ? (
                <Pressable onPress={() => setMonth(currentMonthKey())} hitSlop={8} style={styles.nowLink}>
                  <Text style={styles.nowLinkText}>Back to this month</Text>
                </Pressable>
              ) : null}
            </PrimaryGradient>

            <BudgetAlertBanner alerts={alerts} onPress={() => navigation.navigate('Tabs', { screen: 'Dashboard' })} />

            {monthCount > 0 ? (
              <View style={styles.tools}>
                <View style={styles.search}>
                  <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search title or category"
                    placeholderTextColor={colors.textMuted}
                    style={styles.searchInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    accessibilityLabel="Search expenses"
                  />
                  {query ? (
                    <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel="Clear search">
                      <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                {!searching ? (
                  <Pressable onPress={toggleAll} hitSlop={8} style={styles.toggleAll} accessibilityRole="button">
                    <Text style={styles.toggleAllText}>{everythingOpen ? 'Collapse all' : 'Expand all'}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          isFirstLoad ? undefined : error ? (
            <EmptyState icon="cloud-offline-outline" title="Could not load expenses" message={error} />
          ) : searching ? (
            <EmptyState icon="search-outline" title="No matches" message={`Nothing in ${formatMonth(month)} matches "${query.trim()}".`} />
          ) : (
            <EmptyState
              icon="receipt-outline"
              title={`No expenses in ${formatMonth(month)}`}
              message={isCurrentMonth ? 'Tap + to add your first one.' : 'Use the arrows to look at other months.'}
            />
          )
        }
        refreshControl={
          <RefreshControl refreshing={status === 'loading'} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      />

      {/* Floating action button: the Pressable clips to a circle, the gradient fills it. */}
      <Pressable
        onPress={() => navigation.navigate('AddEditExpense')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="Add expense"
      >
        <PrimaryGradient style={styles.fabInner}>
          <Ionicons name="add" size={30} color={colors.white} />
        </PrimaryGradient>
      </Pressable>
    </Screen>
  );
}

/** A tappable day row: chevron, "Today · 4 items", total. Collapsed days look like cards. */
function DayHeader({ section, onPress }: { section: DaySection; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.dayHeader, !section.expanded && styles.dayHeaderCollapsed, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ expanded: section.expanded }}
      accessibilityLabel={`${formatDayHeading(section.date)}, ${section.count} items, ${formatCurrency(section.total)}`}
    >
      <Ionicons name={section.expanded ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.textMuted} />
      <Text style={styles.dayTitle}>
        {formatDayHeading(section.date)}
        <Text style={styles.dayCount}>
          {'  ·  '}
          {section.count} {section.count === 1 ? 'item' : 'items'}
        </Text>
      </Text>
      <Text style={styles.dayTotal}>{formatCurrency(section.total)}</Text>
    </Pressable>
  );
}

function NavArrow({ icon, label, onPress }: { icon: IoniconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={colors.white} />
    </Pressable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { padding: spacing.md, paddingBottom: 96 },
  separator: { height: spacing.sm },
  summary: {
    borderRadius: radius.xl,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.glow,
  },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryCenter: { alignItems: 'center', flex: 1 },
  summaryLabel: {
    color: colors.onPrimaryMuted,
    fontSize: typography.small,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryTotal: { color: colors.white, fontSize: 36, fontWeight: '700', marginTop: spacing.xs },
  summaryMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  // "33" appended to white = 20% opacity: a glassy button on the gradient
  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: '#FFFFFF33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowPressed: { backgroundColor: '#FFFFFF55' },
  nowLink: { alignSelf: 'center', marginTop: spacing.sm },
  nowLinkText: { color: colors.white, fontSize: typography.small, fontWeight: '600', textDecorationLine: 'underline' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: typography.body, color: colors.text, padding: 0 },
  toggleAll: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  toggleAllText: { fontSize: typography.small, fontWeight: '600', color: colors.primaryLight },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
  },
  dayHeaderCollapsed: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginBottom: 0,
  },
  pressed: { opacity: 0.8 },
  dayTitle: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dayCount: { color: colors.textMuted, fontWeight: '500', textTransform: 'none', letterSpacing: 0 },
  dayTotal: { fontSize: typography.small, fontWeight: '600', color: colors.text },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    overflow: 'hidden',
    ...shadow.glow,
  },
  fabInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fabPressed: { opacity: 0.85 },
});
