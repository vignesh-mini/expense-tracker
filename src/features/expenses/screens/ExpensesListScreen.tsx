import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { ComponentProps } from 'react';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View, type SectionListData } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { EmptyState } from '@/components/EmptyState';
import { Gradient } from '@/components/Gradient';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { Skeleton, SkeletonRows } from '@/components/Skeleton';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Segmented } from '@/components/Segmented';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { ACCOUNT_TYPE_META } from '@/features/accounts/types';
import { BudgetAlertBanner } from '@/features/budgets/components/BudgetAlertBanner';
import { selectBudgetAlerts } from '@/features/budgets/selectors';
import { getCategoryMeta, selectCategoryMetaMap } from '@/features/categories/selectors';
import { layout, colors, radius, shadow, spacing, type, typography } from '@/theme';
import {
  daysAgoISO,
  formatCurrency,
  formatCurrencyShort,
  formatDayHeading,
  formatMonth,
  formatMonthShort,
  monthKey,
  monthsOfYear,
  todayISO,
} from '@/utils/format';
import { ExpenseItem } from '../components/ExpenseItem';
import { TopCategoriesCard } from '../components/TopCategoriesCard';
import { selectExpenseItems, selectExpensesError } from '../expensesSlice';
import { filterSections } from '../listView';
import {
  groupByWeek,
  isCurrentPeriod,
  periodContaining,
  rangeLabel,
  shiftPeriod,
  switchMode,
  type Period,
  type PeriodMode,
} from '../period';
import {
  selectPeriodCashFlow,
  selectPeriodCategorySections,
  selectPeriodSections,
  selectPeriodTopCategories,
} from '../selectors';
import { methodOf, payerLabel, summarizeByMethod, type MethodKey, type PayingAccount } from '../paymentMethods';
import type { Transaction, TransactionKind } from '../types';
import { useT, type Strings } from '@/i18n';

type IoniconName = ComponentProps<typeof Ionicons>['name'];
type GroupBy = 'week' | 'day' | 'category';
type KindFilter = 'all' | TransactionKind;
type MethodFilter = 'all' | MethodKey;

/** Chip look for an entry with no account at all; the label comes from the dictionary. */
const UNTRACKED_META = { icon: 'help-circle-outline', color: colors.textMuted } as const;

/** The period switch, worded in the current language. */
function modeOptions(t: Strings) {
  return [
    { key: 'day', label: t.expenses.day },
    { key: 'week', label: t.expenses.week },
    { key: 'month', label: t.expenses.month },
  ] as const;
}

/**
 * The list's grouping, one level FINER than the period: a month reads as
 * weeks by default (5 cards, not 31), a week as days, a day as one list.
 * Categories is always offered. The first option is each mode's default.
 */
const GROUP_KEYS: Record<PeriodMode, readonly GroupBy[]> = {
  month: ['week', 'day', 'category'],
  week: ['day', 'category'],
  day: ['day', 'category'],
};

function groupOptions(t: Strings, mode: PeriodMode): { key: GroupBy; label: string }[] {
  const label: Record<GroupBy, string> = {
    week: t.expenses.groupWeeks,
    // In the Day view the "days" grouping is a single day: it reads as a list.
    day: mode === 'day' ? t.expenses.groupList : t.expenses.groupDays,
    category: t.expenses.groupCategories,
  };
  return GROUP_KEYS[mode].map((key) => ({ key, label: label[key] }));
}

/** "Jan" … "Dec" in the current language, for the pure `rangeLabel`. */
function shortMonths(): string[] {
  return monthsOfYear('2026').map((key) => formatMonthShort(key));
}

/** The hero's line: "Spent today", "Spent this week · 21 – 27 Dec", "Spent in December 2026". */
function heroLabel(t: Strings, period: Period, today: string): string {
  if (period.mode === 'day') {
    // Compare DATES, not the heading text: "Today" is "இன்று" in Tamil.
    if (period.start === today) return t.expenses.spentToday;
    if (period.start === daysAgoISO(1)) return t.expenses.spentYesterday;
    return t.expenses.spentOn(formatDayHeading(period.start));
  }
  if (period.mode === 'week') {
    const range = rangeLabel(period.start, period.end, shortMonths());
    return isCurrentPeriod(period, today) ? t.expenses.spentThisWeek(range) : t.expenses.spentIn(range);
  }
  return t.expenses.spentInMonth(formatMonth(monthKey(period.start)));
}

/** The period inside a sentence: "today", "this week", "on Sun, 20 Dec", "in 14 – 20 Dec", "in December 2026". */
function inPeriodWords(t: Strings, period: Period, today: string): string {
  if (isCurrentPeriod(period, today)) return t.expenses.thisPeriod[period.mode];
  if (period.mode === 'month') return t.expenses.inPeriod(formatMonth(monthKey(period.start)));
  if (period.mode === 'day') return t.expenses.onDay(formatDayHeading(period.start));
  return t.expenses.inPeriod(rangeLabel(period.start, period.end, shortMonths()));
}

// The same three words as the form's kind switch, in the plural (audit L11): a chip that
// said "Spent" next to a segment that said "Expense" read as two different things.
const KIND_KEYS: readonly KindFilter[] = ['all', 'expense', 'income', 'transfer'];

function kindLabel(t: Strings, key: KindFilter): string {
  if (key === 'all') return t.kinds.all;
  if (key === 'expense') return t.kinds.expenses;
  if (key === 'income') return t.kinds.income;
  return t.kinds.transfers;
}

/**
 * What the SectionList renders: a group plus the UI facts it needs.
 * `count` is the real number of items even when `data` is emptied to
 * collapse the group; `expanded` drives the chevron. Category groups also
 * carry an icon and colour for their header. `income` is what the group
 * received, kept apart from `total` (spent) so a day never nets the two.
 */
interface ListSection {
  key: string;
  title: string;
  total: number;
  income: number;
  count: number;
  expanded: boolean;
  data: Transaction[];
  icon?: IoniconName;
  color?: string;
}
type SectionHeaderInfo = { section: SectionListData<Transaction, ListSection> };

/** In the Days view, how many of the newest days start open. */
const OPEN_BY_DEFAULT = 2;

/**
 * The list can be grouped BY DAY (with a subtotal per day) or BY CATEGORY
 * (biggest first), filtered by kind, and can page through months. Grouping
 * uses SectionList, FlatList's sibling that takes `sections: { data: Item[] }[]`
 * and renders a header before each group.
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

  const loading = useAppSelector(selectExpensesLoading); // idle or loading; `cached` counts as loaded
  const error = useAppSelector(selectExpensesError);
  const hasAnyTransactions = useAppSelector((state) => selectExpenseItems(state).length > 0);
  const metaMap = useAppSelector(selectCategoryMetaMap);

  // Which day, week or month is shown. Local state, not Redux: no other screen needs it. The
  // Period OBJECT lives in state, so the selectors get the same reference each render (memoized).
  const today = todayISO();
  const [period, setPeriod] = useState<Period>(() => periodContaining('month', todayISO()));
  const month = monthKey(period.start); // budgets are monthly: the alerts follow the month you are in
  const daySections = useAppSelector((state) => selectPeriodSections(state, period));
  const categorySections = useAppSelector((state) => selectPeriodCategorySections(state, period));
  const flow = useAppSelector((state) => selectPeriodCashFlow(state, period));
  const topCategories = useAppSelector((state) => selectPeriodTopCategories(state, period));
  const alerts = useAppSelector((state) => selectBudgetAlerts(state, month));
  const periodCount = daySections.reduce((count, section) => count + section.data.length, 0);
  const isCurrent = isCurrentPeriod(period, today);
  const t = useT();
  const mode = period.mode;

  // ----- view state: grouping, kind filter, search text, per-group overrides, "all" mode -----
  const [groupBy, setGroupBy] = useState<GroupBy>('week');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  // Inside "Expenses": which account paid (a specific card, bank account, cash...). Only meaningful while the kind is Expenses.
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');
  const [query, setQuery] = useState('');
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [allMode, setAllMode] = useState<'expand' | 'collapse' | null>(null);

  // Resetting view state is part of the EVENT that changes the month or the
  // grouping, not an effect that reacts to it afterwards (that would render
  // the stale state once, then render again). So the handlers do the resetting.
  const changeKind = (next: KindFilter) => {
    setKindFilter(next);
    setMethodFilter('all');
  };
  const changePeriod = (next: Period) => {
    setPeriod(next);
    setMethodFilter('all'); // the methods on offer change with the period
    setQuery('');
    setOverrides({});
    setAllMode(null);
  };
  // Day/Week/Month: stay around the date you were looking at, and take that mode's default grouping.
  const changeMode = (mode: PeriodMode) => {
    if (mode === period.mode) return;
    changePeriod(switchMode(period, mode, today));
    setGroupBy(GROUP_KEYS[mode][0]);
  };
  const changeGroupBy = (next: GroupBy) => {
    setGroupBy(next);
    setOverrides({});
    setAllMode(null);
  };

  // Tapping a top-spending row opens the same detail screen the dashboard uses. Its `period` is a
  // date PREFIX, so a day passes itself and a week (no prefix spans one) passes its month.
  const showCategory = (category: string) =>
    navigation.navigate('CategoryExpenses', { category, period: period.mode === 'day' ? period.start : month });

  /**
   * Derive what to render from (selector output + view state). useMemo keeps
   * the section objects stable between renders so SectionList does not
   * re-measure every row on each keystroke elsewhere.
   */
  // How the month's spending was paid: account id -> name and type, then totals per account for the chips.
  const accounts = useAppSelector(selectAccounts);
  const payers = useMemo(
    () =>
      Object.fromEntries(accounts.map((account) => [account.id, { name: account.name, type: account.type }])) as Record<
        string,
        PayingAccount
      >,
    [accounts],
  );
  const methods = useMemo(
    () =>
      summarizeByMethod(
        daySections.flatMap((section) => section.data),
        payers,
      ),
    [daySections, payers],
  );

  const sections = useMemo<ListSection[]>(() => {
    const needle = query.trim().toLowerCase();
    const searching = needle.length > 0;
    const matches = (item: Transaction) =>
      (kindFilter === 'all' || item.kind === kindFilter) &&
      (kindFilter !== 'expense' || methodFilter === 'all' || methodOf(item, payers) === methodFilter) &&
      (!searching ||
        item.title.toLowerCase().includes(needle) ||
        item.note.toLowerCase().includes(needle) ||
        String(item.amount).includes(needle) ||
        getCategoryMeta(metaMap, item.category).label.toLowerCase().includes(needle));

    // Normalise both groupings to the same shape; only the header differs.
    const source =
      groupBy === 'week'
        ? groupByWeek(
            daySections.flatMap((section) => section.data),
            period,
          ).map((week) => ({ key: week.key, title: rangeLabel(week.start, week.end, shortMonths()), data: week.data }))
        : groupBy === 'day'
          ? daySections.map((section) => ({
              key: section.date,
              title: formatDayHeading(section.date),
              data: section.data,
            }))
          : categorySections.map((section) => {
              const meta = getCategoryMeta(metaMap, section.category);
              return {
                key: section.category,
                title: meta.label,
                data: section.data,
                icon: meta.icon,
                color: meta.color,
              };
            });

    // "Apply the filter, then total each group" is pure and tested (listView.ts, audit L6): a
    // group's numbers always describe the rows you can see, and an emptied group is dropped.
    // Only the open/closed decision, which is view state, stays here.
    return filterSections(source, matches).map((group, index) => {
      // Day view: its one list is open. Days: the newest two groups WITH matches. Weeks: the newest
      // one. Categories: all closed, so the list reads as a breakdown.
      const openByDefault =
        period.mode === 'day' ? true : groupBy === 'day' ? index < OPEN_BY_DEFAULT : groupBy === 'week' && index === 0;
      // Precedence: a group the user tapped > Expand/Collapse all > the default.
      const expanded = searching || (overrides[group.key] ?? (allMode ? allMode === 'expand' : openByDefault));
      return { ...group, expanded, data: expanded ? group.data : [] };
    });
  }, [
    daySections,
    categorySections,
    groupBy,
    period,
    kindFilter,
    methodFilter,
    payers,
    query,
    overrides,
    allMode,
    metaMap,
  ]);

  const everythingOpen = sections.every((section) => section.expanded);

  // A tapped group records an explicit override; the header knows its current state.
  const setGroupExpanded = useCallback((key: string, expanded: boolean) => {
    setOverrides((current) => ({ ...current, [key]: expanded }));
  }, []);

  const toggleAll = () => {
    setOverrides({});
    setAllMode(everythingOpen ? 'collapse' : 'expand');
  };

  // useCallback keeps the SAME function identity between renders, which is
  // what lets memo(ExpenseItem) skip re-rendering unchanged rows.
  const openExpense = useCallback(
    (id: string) => navigation.navigate('AddEditExpense', { expenseId: id }),
    [navigation],
  );

  /**
   * Lesson 27: a group is ONE white card. SectionList has no "card around a
   * section", so the pieces build it: the header is the card's top, each row
   * a white slice, and the last row (`!nextItem`) rounds the bottom. Rows are
   * the bare 'plain' variant with a divider above each, including the first,
   * which separates it from the header.
   */
  const renderItem = useCallback(
    ({ item, index, section }: { item: Transaction; index: number; section: ListSection }) => (
      <View style={[styles.slice, index === section.data.length - 1 && styles.sliceLast]}>
        {/* The group already says the day (Days) or the category (Categories); the caption drops it. */}
        <ExpenseItem
          expense={item}
          onPress={openExpense}
          variant="plain"
          showDate={groupBy !== 'day'}
          showCategory={groupBy !== 'category'}
        />
      </View>
    ),
    [openExpense, groupBy],
  );

  const renderSectionHeader = useCallback(
    ({ section }: SectionHeaderInfo) => (
      <GroupHeader section={section} onPress={() => setGroupExpanded(section.key, !section.expanded)} />
    ),
    [setGroupExpanded],
  );

  const isFirstLoad = loading && !hasAnyTransactions;
  const searching = query.trim().length > 0;

  return (
    // No navigator header (lesson 27): the screen draws its own title, so it protects the top edge.
    <Screen edges={['top']} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            {/* Title and the period switch share a row: the switch decides what everything below covers. */}
            <View style={styles.titleRow}>
              <Text style={styles.screenTitle} accessibilityRole="header">
                {t.expenses.title}
              </Text>
              <Segmented options={modeOptions(t)} value={period.mode} onChange={changeMode} />
            </View>
            {isFirstLoad ? (
              // First load (lesson 26): the hero too, or it flashes "₹0.00 / 0 transactions" before the data.
              <Skeleton height={128} style={styles.summarySkeleton} />
            ) : (
              <PrimaryGradient style={styles.summary}>
                <View style={styles.summaryRow}>
                  <NavArrow
                    icon="chevron-back"
                    label={t.expenses.previous[mode]}
                    onPress={() => changePeriod(shiftPeriod(period, -1))}
                  />
                  <View style={styles.summaryCenter}>
                    <Text style={styles.summaryLabel} numberOfLines={1}>
                      {heroLabel(t, period, today)}
                    </Text>
                    <Text style={styles.summaryTotal} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(flow.spent)}
                    </Text>
                    {/* One short line (lesson 27): Home's tiles already show the full breakdown.
                      Lesson 21: day totals below include savings and investments; the big number does not. */}
                    <Text style={styles.summaryMeta} numberOfLines={1}>
                      {flow.income > 0
                        ? `${t.expenses.inMoney(formatCurrencyShort(flow.income))} · ${
                            flow.saved >= 0
                              ? t.expenses.savedMoney(formatCurrencyShort(flow.saved))
                              : t.expenses.overBy(formatCurrencyShort(-flow.saved))
                          }`
                        : t.common.transactions(periodCount)}
                    </Text>
                  </View>
                  <NavArrow
                    icon="chevron-forward"
                    label={t.expenses.next[mode]}
                    onPress={() => changePeriod(shiftPeriod(period, 1))}
                    disabled={isCurrent}
                  />
                </View>
                {!isCurrent ? (
                  <Pressable
                    onPress={() => changePeriod(periodContaining(period.mode, today))}
                    hitSlop={8}
                    style={styles.nowLink}
                  >
                    <Text style={styles.nowLinkText}>{t.expenses.backTo[mode]}</Text>
                  </Pressable>
                ) : null}
              </PrimaryGradient>
            )}

            <BudgetAlertBanner alerts={alerts} onPress={() => navigation.navigate('Tabs', { screen: 'Dashboard' })} />

            {periodCount > 0 ? (
              <>
                <TopCategoriesCard categories={topCategories} metaMap={metaMap} onSelect={showCategory} />
                <View style={styles.tools}>
                  <Segmented options={groupOptions(t, mode)} value={groupBy} onChange={changeGroupBy} />
                  {!searching && period.mode !== 'day' ? (
                    <Pressable onPress={toggleAll} hitSlop={8} style={styles.toggleAll} accessibilityRole="button">
                      <Text style={styles.toggleAllText}>
                        {everythingOpen ? t.common.collapseAll : t.common.expandAll}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.search}>
                  <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t.expenses.search}
                    placeholderTextColor={colors.textMuted}
                    style={styles.searchInput}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    accessibilityLabel="Search transactions"
                  />
                  {query ? (
                    <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityLabel={t.expenses.clearSearch}>
                      <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                {/* Kind filter: tiny chips, because the common case is "All". */}
                <View style={styles.kinds}>
                  {KIND_KEYS.map((key) => ({ key, label: kindLabel(t, key) })).map((option) => {
                    const selected = option.key === kindFilter;
                    return (
                      <Pressable
                        key={option.key}
                        onPress={() => changeKind(option.key)}
                        style={[styles.kindChip, selected && styles.kindChipSelected]}
                        hitSlop={{ top: 6, bottom: 6 }}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        {selected ? (
                          <Gradient style={styles.kindChipFill}>
                            <Text style={[styles.kindChipText, styles.kindChipTextSelected]}>{option.label}</Text>
                          </Gradient>
                        ) : (
                          <Text style={[styles.kindChipText, styles.kindChipFill]}>{option.label}</Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
                {/* Inside Expenses: how it was paid. One chip per method that has entries, with its total. */}
                {kindFilter === 'expense' && methods.length > 0 ? (
                  <View style={styles.methods}>
                    <MethodChip
                      label={t.kinds.all}
                      icon="apps-outline"
                      color={colors.hero}
                      amount={methods.reduce((sum, method) => sum + method.total, 0)}
                      selected={methodFilter === 'all'}
                      onPress={() => setMethodFilter('all')}
                    />
                    {methods.map((method) => {
                      const payer = payers[method.key];
                      const meta = payer ? ACCOUNT_TYPE_META[payer.type] : UNTRACKED_META;
                      const untracked = t.expenses.notTracked;
                      return (
                        <MethodChip
                          key={method.key}
                          label={payer ? payerLabel(payer) : untracked}
                          icon={meta.icon}
                          color={meta.color}
                          amount={method.total}
                          selected={methodFilter === method.key}
                          onPress={() => setMethodFilter(method.key)}
                        />
                      );
                    })}
                  </View>
                ) : null}
              </>
            ) : null}
          </>
        }
        ListEmptyComponent={
          isFirstLoad ? (
            // First load (lesson 26): grey rows under the real header, so the list does not flash empty.
            <View style={styles.skeleton}>
              <SkeletonRows count={6} />
            </View>
          ) : error ? (
            <EmptyState icon="cloud-offline-outline" title={t.expenses.couldNotLoad} message={error} />
          ) : searching || kindFilter !== 'all' ? (
            <EmptyState
              icon="search-outline"
              title={t.expenses.noMatches}
              message={t.expenses.nothingMatches(inPeriodWords(t, period, today))}
            />
          ) : (
            <EmptyState
              icon="receipt-outline"
              title={t.expenses.nothing(inPeriodWords(t, period, today))}
              message={isCurrent ? t.expenses.tapPlus : t.expenses.useArrows[mode]}
            />
          )
        }
        // No pull-to-refresh since lesson 23: the list is live, there is nothing to refresh.
      />

      {/* Floating action button: the Pressable clips to a circle, the gradient fills it.
          Opens an expense; the form's kind switch covers income and transfers. */}
      {/* A smaller pill above it for the second way in: several expenses for one day in one go.
          It carries a LABEL now (audit M14): a bare "layers" glyph explained nothing. The other
          option, one FAB that opens a two-option dialog, was rejected because it would charge the
          common action (add one entry) an extra tap to explain the rare one; a word costs nothing. */}
      <Pressable
        onPress={() => navigation.navigate('AddMultipleExpenses')}
        style={({ pressed }) => [styles.fabMini, pressed && styles.fabPressed]}
        hitSlop={{ top: 4, bottom: 4 }}
        accessibilityRole="button"
        accessibilityLabel="Add many expenses for one day"
      >
        <Ionicons name="layers-outline" size={18} color={colors.hero} />
        <Text style={styles.fabMiniText}>{t.expenses.addMany}</Text>
      </Pressable>
      <Pressable
        onPress={() => navigation.navigate('AddEditExpense')}
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        accessibilityRole="button"
        accessibilityLabel="Add transaction"
      >
        <PrimaryGradient style={styles.fabInner}>
          <Ionicons name="add" size={30} color={colors.white} />
        </PrimaryGradient>
      </Pressable>
    </Screen>
  );
}

/** One "paid by" chip: icon, label and what was spent that way; the chosen one wears its own colour. */
function MethodChip({
  label,
  icon,
  color,
  amount,
  selected,
  onPress,
}: {
  label: string;
  icon: IoniconName;
  color: string;
  amount: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      hitSlop={6}
      onPress={onPress}
      style={[styles.methodChip, selected && { backgroundColor: `${color}1F`, borderColor: color }]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, spent ${formatCurrency(amount)}`}
    >
      <Ionicons name={icon} size={14} color={selected ? color : colors.textMuted} />
      <Text style={[styles.methodText, selected && { color, fontWeight: '800' }]}>{label}</Text>
      <Text style={[styles.methodAmount, selected && { color }]}>{formatCurrencyShort(amount)}</Text>
    </Pressable>
  );
}

/**
 * A tappable group row: chevron, icon (categories only), "Title · 4 items",
 * spent on the right and "+received" under it when the group has income.
 * Open, it is the top of the group's card; collapsed, it is the whole card,
 * so a fully collapsed month reads as a tidy breakdown.
 */
function GroupHeader({ section, onPress }: { section: ListSection; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.groupHeader,
        !section.expanded && styles.groupHeaderCollapsed,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ expanded: section.expanded }}
      accessibilityLabel={`${section.title}, ${section.count} items, spent ${formatCurrency(section.total)}`}
    >
      <Ionicons name={section.expanded ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.textMuted} />
      {section.icon ? <Ionicons name={section.icon} size={18} color={section.color ?? colors.textMuted} /> : null}
      <Text style={styles.groupTitle} numberOfLines={1}>
        {section.title}
        <Text style={styles.groupCount}>
          {'  ·  '}
          {t.common.items(section.count)}
        </Text>
      </Text>
      <View style={styles.groupAmounts}>
        {section.total > 0 || section.income === 0 ? (
          <Text style={styles.groupTotal}>{formatCurrency(section.total)}</Text>
        ) : null}
        {section.income > 0 ? <Text style={styles.groupIncome}>+{formatCurrency(section.income)}</Text> : null}
      </View>
    </Pressable>
  );
}

function NavArrow({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: IoniconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed, disabled && styles.arrowDisabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={22} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Same top offset as the other tabs (Screen padding + title gap), so nothing jumps when swiping between them.
  list: { paddingHorizontal: 18, paddingTop: layout.screenTop, paddingBottom: 96 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: 14,
  },
  screenTitle: { ...type.screenTitle, color: colors.text, flexShrink: 1 },
  // A row's slice of its group card; the last one closes the card.
  slice: { backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  sliceLast: { borderBottomLeftRadius: radius.tile, borderBottomRightRadius: radius.tile },
  summary: {
    borderRadius: radius.hero,
    padding: 20,
    marginBottom: 14,
  },
  summarySkeleton: { borderRadius: radius.hero, marginBottom: 14 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryCenter: { alignItems: 'center', flex: 1 },
  summaryLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  summaryTotal: { ...type.balance, color: colors.white, marginTop: spacing.xs },
  summaryMeta: { color: colors.onPrimaryMuted, fontSize: 12.5, fontWeight: '600', marginTop: spacing.xs },
  // the hero chip's translucent white: a round button that belongs to the green card
  arrow: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.whiteSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowPressed: { backgroundColor: colors.onPrimaryMuted },
  arrowDisabled: { opacity: 0.35 },
  nowLink: { alignSelf: 'center', marginTop: spacing.sm },
  nowLinkText: { color: colors.white, fontSize: typography.small, fontWeight: '600', textDecorationLine: 'underline' },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  toggleAll: { paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  toggleAllText: { ...type.link, color: colors.primaryLight },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    ...shadow.card,
    marginBottom: spacing.sm,
  },
  searchInput: { flex: 1, fontSize: typography.body, color: colors.text, padding: 0 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  kindChip: {
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  kindChipSelected: { borderColor: colors.hero },
  kindChipFill: { paddingVertical: spacing.sm - 1, paddingHorizontal: spacing.md },
  kindChipText: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  kindChipTextSelected: { color: colors.white, fontWeight: '800' },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.xs },
  methodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 11,
  },
  methodText: { ...type.chip, color: colors.textMuted },
  methodAmount: { ...type.axis, color: colors.textMuted },
  // The group card has no shadow: it is built from slices, and a shadow per slice would show seams.
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.tile,
    borderTopRightRadius: radius.tile,
  },
  groupHeaderCollapsed: { borderRadius: radius.tile },
  pressed: { backgroundColor: colors.pressed },
  groupTitle: { fontSize: 13, fontWeight: '800', flex: 1, color: colors.text },
  groupCount: { color: colors.textMuted, fontWeight: '500' },
  groupAmounts: { alignItems: 'flex-end' },
  groupTotal: { ...type.listAmount, fontSize: 13, color: colors.text },
  groupIncome: { fontSize: 11.5, fontWeight: '700', color: colors.primaryLight },
  skeleton: { marginTop: spacing.sm },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: spacing.md,
    width: 56,
    height: 56,
    borderRadius: radius.full,
    overflow: 'hidden',
    ...shadow.control,
  },
  // Right-aligned with the main FAB. 40px tall, so the Pressable adds hitSlop to reach the 44px rule.
  fabMini: {
    position: 'absolute',
    right: 18,
    bottom: spacing.md + 56 + 10,
    height: 40,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.control,
  },
  fabMiniText: { ...type.chip, color: colors.hero },
  fabInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fabPressed: { opacity: 0.85 },
});
