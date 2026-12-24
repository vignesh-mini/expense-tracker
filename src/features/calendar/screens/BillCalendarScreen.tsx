import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect, useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { useAppSelector } from '@/app/hooks';
import { selectExpensesLoading } from '@/app/loadingSelectors';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ListRow } from '@/components/ListRow';
import { PrimaryGradient } from '@/components/PrimaryGradient';
import { Screen } from '@/components/Screen';
import { SkeletonHero, SkeletonRows } from '@/components/Skeleton';
import type { RootStackParamList } from '@/navigation/types';
import { colors, layout, radius, shadow, spacing, tints, typography, type TintName } from '@/theme';
import {
  formatCurrency,
  formatDateShort,
  formatMonth,
  formatSignedCurrency,
  monthKey,
  shiftMonth,
  todayISO,
} from '@/utils/format';
import { dateLocale, useT } from '@/i18n';
import { calendarTotals, monthGrid, type BillEvent, type BillSource, type BillStatus } from '../billCalendar';
import { selectBillCalendar } from '../selectors';

type Props = NativeStackScreenProps<RootStackParamList, 'BillCalendar'>;
type IoniconName = ComponentProps<typeof Ionicons>['name'];

const SOURCE_ICON: Record<BillSource, IoniconName> = {
  rule: 'repeat-outline',
  loan: 'calculator-outline',
  card: 'card-outline',
  fund: 'shield-checkmark-outline',
  subscription: 'sync-outline',
};

/** Peach = act now, sand = coming, mint = done, neutral = only an estimate. */
const STATUS_TINT: Record<BillStatus, TintName> = {
  overdue: 'peach',
  due: 'sand',
  done: 'mint',
  expected: 'neutral',
};

/** The most urgent status of a day decides its dot. */
const URGENCY: BillStatus[] = ['overdue', 'due', 'expected', 'done'];

/**
 * Every due date in one month (lesson 46): what is still to pay on top, a
 * month grid with a dot on each day that has something due, and the dues as
 * rows. Tap a day to see only that day. Every row opens where that due lives
 * (the rule, the loan, the card, the goal). Nothing here adds money up except
 * through calendarTotals.
 */
export function BillCalendarScreen({ route, navigation }: Props) {
  const t = useT();
  const today = todayISO();
  const month = route.params?.month ?? monthKey(today);
  const events = useAppSelector((state) => selectBillCalendar(state, month, today));
  const loading = useAppSelector(selectExpensesLoading);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const totals = calendarTotals(events, today);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          title={t.calendar.rules}
          icon="repeat-outline"
          iconPosition="left"
          size="xs"
          variant="secondary"
          onPress={() => navigation.navigate('Recurring')}
        />
      ),
    });
  }, [navigation, t]);

  // Moving the month clears the picked day in the same tap (never in an effect).
  const goTo = (delta: number) => {
    setSelectedDay(null);
    navigation.setParams({ month: shiftMonth(month, delta) });
  };

  const byDay = new Map<string, BillEvent[]>();
  for (const event of events) byDay.set(event.date, [...(byDay.get(event.date) ?? []), event]);
  const shown = selectedDay ? (byDay.get(selectedDay) ?? []) : events;
  // Narrow weekday names in the app's language, from a week that starts on a Sunday (6 Dec 2026).
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 11, 6 + i).toLocaleDateString(dateLocale(), { weekday: 'narrow' }),
  );

  const open = (event: BillEvent) => {
    switch (event.source) {
      case 'rule':
        // A remind-only rule not entered yet: straight to its entry, as on Home.
        return event.manual && event.status !== 'done'
          ? navigation.navigate('AddEditExpense', { ruleId: event.refId })
          : navigation.navigate('AddEditRecurring', { ruleId: event.refId });
      case 'loan':
        return navigation.navigate('LoanDetail', { loanId: event.refId });
      case 'card':
        return navigation.navigate('CardDetail', { accountId: event.refId });
      case 'fund':
        return navigation.navigate('AddEditGoal', { goalId: event.refId });
      case 'subscription':
        return navigation.navigate('Recurring');
    }
  };

  const header = (
    <View style={styles.switcher}>
      <Pressable
        onPress={() => goTo(-1)}
        style={styles.arrow}
        accessibilityRole="button"
        accessibilityLabel={t.calendar.previous}
      >
        <Ionicons name="chevron-back" size={20} color={colors.text} />
      </Pressable>
      <Text style={styles.monthName} numberOfLines={1}>
        {formatMonth(month)}
      </Text>
      <Pressable
        onPress={() => goTo(1)}
        style={styles.arrow}
        accessibilityRole="button"
        accessibilityLabel={t.calendar.next}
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
        <SkeletonRows count={4} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']}>
      {header}

      <PrimaryGradient style={styles.hero}>
        <Text style={styles.heroLabel}>{t.calendar.stillToPay}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(totals.stillToPay)}
        </Text>
        <Text style={styles.heroMeta}>
          {t.calendar.totals(formatCurrency(totals.out), formatCurrency(totals.nextSevenDays))}
        </Text>
      </PrimaryGradient>

      <View style={styles.grid}>
        <View style={styles.week}>
          {weekdays.map((name, i) => (
            <Text key={i} style={styles.weekday}>
              {name}
            </Text>
          ))}
        </View>
        {monthGrid(month).map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((date, d) => {
              if (!date) return <View key={d} style={styles.cell} />;
              const dues = byDay.get(date) ?? [];
              const status = URGENCY.find((s) => dues.some((event) => event.status === s));
              const selected = date === selectedDay;
              return (
                <Pressable
                  key={date}
                  onPress={() => setSelectedDay(selected ? null : date)}
                  style={[styles.cell, date === today && styles.today, selected && styles.selected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t.calendar.dayLabel(formatDateShort(date, today), dues.length)}
                >
                  <Text style={[styles.dayNumber, selected && styles.dayNumberSelected]}>{Number(date.slice(8))}</Text>
                  {status ? (
                    <View style={[styles.dot, { backgroundColor: tints[STATUS_TINT[status]].text }]} />
                  ) : (
                    <View style={styles.dotSpace} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Card
        title={selectedDay ? t.calendar.day(formatDateShort(selectedDay, today)) : t.calendar.all}
        action={selectedDay ? { label: t.calendar.showAll, onPress: () => setSelectedDay(null) } : undefined}
      >
        {shown.length === 0 ? (
          <Text style={styles.empty}>{selectedDay ? t.calendar.nothingOnDay : t.calendar.nothing}</Text>
        ) : (
          shown.map((event, index) => {
            const tint = STATUS_TINT[event.status];
            return (
              <ListRow
                key={event.key}
                first={index === 0}
                icon={SOURCE_ICON[event.source]}
                color={tints[tint].text}
                tint={tints[tint].fill}
                title={event.title}
                caption={`${formatDateShort(event.date, today)} · ${t.calendar.source[event.source]}`}
                badge={{ label: t.calendar.status[event.status], tint }}
                value={
                  formatSignedCurrency(
                    event.amount,
                    event.direction === 'in' ? 'in' : event.direction === 'out' ? 'out' : 'none',
                  ) + (event.status === 'expected' && event.source === 'card' ? ` ${t.calendar.estimate}` : '')
                }
                valueTone={event.direction === 'in' ? 'in' : event.status === 'done' ? 'muted' : 'default'}
                dim={event.status === 'done'}
                onPress={() => open(event)}
              />
            );
          })
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
  monthName: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800', color: colors.text },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { borderRadius: radius.hero, padding: 20, marginBottom: 14 },
  heroLabel: { color: colors.onPrimaryMuted, fontSize: 13, fontWeight: '600' },
  heroValue: { color: colors.white, fontSize: 36, fontWeight: '800', letterSpacing: -1, marginTop: spacing.xs },
  heroMeta: { color: colors.onPrimaryMuted, fontSize: typography.small, marginTop: spacing.xs },
  grid: {
    backgroundColor: colors.surface,
    borderRadius: radius.cardL,
    padding: spacing.sm,
    marginBottom: layout.block,
    ...shadow.card,
  },
  week: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textMuted,
    paddingVertical: spacing.xs,
  },
  cell: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, gap: 3 },
  today: { borderWidth: 1.5, borderColor: colors.primaryLight },
  selected: { backgroundColor: colors.primary },
  dayNumber: { fontSize: typography.small, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'] },
  dayNumberSelected: { color: colors.white, fontWeight: '800' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotSpace: { height: 6 },
  empty: { fontSize: typography.small, color: colors.textMuted, lineHeight: 18 },
});
