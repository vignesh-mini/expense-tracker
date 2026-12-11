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
import { Segmented } from '@/components/Segmented';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts } from '@/features/budgets/selectors';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { colors, radius, shadow, spacing, typography } from '@/theme';
import { currentMonthKey, formatCurrency, formatDayHeading, formatMonth, shiftMonth } from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { fetchExpenses, selectExpenseItems, selectExpensesError, selectExpensesStatus } from '../expensesSlice';
import { selectMonthCategorySections, selectMonthSections, selectMonthTotal } from '../selectors';
import type { Expense } from '../types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];
type GroupBy = 'day' | 'category';

const GROUP_OPTIONS = [
  { key: 'day', label: 'Days' },
  { key: 'category', label: 'Categories' },
] as const;

/**
 * What the SectionList renders: a group plus the UI facts it needs.
 * `count` is the real number of items even when `data` is emptied to
 * collapse the group; `expanded` drives the chevron. Category groups also
 * carry an icon and colour for their header.
 */
interface ListSection {
  key: string;
  title: string;
  total: number;
  count: number;
  expanded: boolean;
  data: Expense[];
  icon?: IoniconName;
  color?: string;
}
type SectionHeaderInfo = { section: SectionListData<Expense, ListSection> };

/** In the Days view, how many of the newest days start open. */
const OPEN_BY_DEFAULT = 2;

/**
 * The list can be grouped BY DAY (with a subtotal per day) or BY CATEGORY
 * (biggest first), and can page through months. Grouping uses SectionList,
 * FlatList's sibling that takes `sections: { data: Item[] }[]` and renders a
 * header before each group.
 *
 * Long months are kept short two ways (lesson 11):
 *   - groups are COLLAPSIBLE: a collapsed group is a section with `data: []`,
 *     so SectionList draws only its header. No second list type needed.
 *   - a SEARCH box filters rows by title or category before grouping.
 *
 * Both groupings come from memoized selectors; this component only decides
 * which one to show and how much of it is open.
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
  const categorySections = useAppSelector((state) => selectMonthCategorySections(state, month));
  const monthTotal = useAppSelector((state) => selectMonthTotal(state, month));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const monthCount = daySections.reduce((count, section) => count + section.data.length, 0);
  const isCurrentMonth = month === currentMonthKey();

  // ----- view state: grouping, search text, per-group overrides, "all" mode -----
  const [groupBy, setGroupBy] = useState<GroupBy>('day');
  const [query, setQuery] = useState('');
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [allMode, setAllMode] = useState<'expand' | 'collapse' | null>(null);

  // A new month or a new grouping starts fresh.
  useEffect(() => {
    setOverrides({});
    setAllMode(null);
  }, [month, groupBy]);
  useEffect(() => {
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
  const sections = useMemo<ListSection[]>(() => {
    const needle = query.trim().toLowerCase();
    const searching = needle.length > 0;

    // Normalise both groupings to the same shape; only the header differs.
    const source =
      groupBy === 'day'
        ? daySections.map((section) => ({
            key: section.date,
            title: formatDayHeading(section.date),
            total: section.total,
            data: section.data,
          }))
        : categorySections.map((section) => {
            const meta = getCategoryMeta(metaMap, section.category);
            return {
              key: section.category,
              title: meta.label,
              total: section.total,
              data: section.data,
              icon: meta.icon,
              color: meta.color,
            };
          });

    return source
      .map((group, index) => {
        const data = searching
          ? group.data.filter(
              (item) =>
                item.title.toLowerCase().includes(needle) ||
                getCategoryMeta(metaMap, item.category).label.toLowerCase().includes(needle),
            )
          : group.data;
        const total = searching ? data.reduce((sum, item) => sum + item.amount, 0) : group.total;
        // Days: newest two open. Categories: all closed, so the list reads as a breakdown.
        const openByDefault = groupBy === 'day' ? index < OPEN_BY_DEFAULT : false;
        // Precedence: a group the user tapped > Expand/Collapse all > the default.
        const expanded = searching || (overrides[group.key] ?? (allMode ? allMode === 'expand' : openByDefault));
        return { ...group, total, count: data.length, expanded, data: expanded ? data : [] };
      })
      .filter((section) => section.count > 0);
  }, [daySections, categorySections, groupBy, query, overrides, allMode, metaMap]);

  const everythingOpen = sections.every((section) => section.expanded);

  // A tapped group records an explicit override; the header knows its current state.
  const setGroupExpanded = useCallback((key: string, expanded: boolean) => {
    setOverrides((current) => ({ ...current, [key]: expanded }));
  }, []);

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

  const renderSectionHeader = useCallback(
    ({ section }: SectionHeaderInfo) => (
      <GroupHeader section={section} onPress={() => setGroupExpanded(section.key, !section.expanded)} />
    ),
    [setGroupExpanded],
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
              <>
                <View style={styles.tools}>
                  <Segmented options={GROUP_OPTIONS} value={groupBy} onChange={setGroupBy} />
                  {!searching ? (
                    <Pressable onPress={toggleAll} hitSlop={8} style={styles.toggleAll} accessibilityRole="button">
                      <Text style={styles.toggleAllText}>{everythingOpen ? 'Collapse all' : 'Expand all'}</Text>
                    </Pressable>
                  ) : null}
                </View>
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
              </>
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

/**
 * A tappable group row: chevron, icon (categories only), "Title · 4 items",
 * total. Collapsed groups look like cards so a fully collapsed month reads
 * as a tidy breakdown.
 */
function GroupHeader({ section, onPress }: { section: ListSection; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.groupHeader, !section.expanded && styles.groupHeaderCollapsed, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ expanded: section.expanded }}
      accessibilityLabel={`${section.title}, ${section.count} items, ${formatCurrency(section.total)}`}
    >
      <Ionicons name={section.expanded ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.textMuted} />
      {section.icon ? <Ionicons name={section.icon} size={18} color={section.color ?? colors.textMuted} /> : null}
      <Text style={styles.groupTitle} numberOfLines={1}>
        {section.title}
        <Text style={styles.groupCount}>
          {'  ·  '}
          {section.count} {section.count === 1 ? 'item' : 'items'}
        </Text>
      </Text>
      <Text style={styles.groupTotal}>{formatCurrency(section.total)}</Text>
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
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  toggleAll: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  toggleAllText: { fontSize: typography.small, fontWeight: '600', color: colors.primaryLight },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 42,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.xs,
  },
  searchInput: { flex: 1, fontSize: typography.body, color: colors.text, padding: 0 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
  },
  groupHeaderCollapsed: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    marginBottom: 0,
  },
  pressed: { opacity: 0.8 },
  groupTitle: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  groupCount: { color: colors.textMuted, fontWeight: '500', textTransform: 'none', letterSpacing: 0 },
  groupTotal: { fontSize: typography.small, fontWeight: '600', color: colors.text },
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
