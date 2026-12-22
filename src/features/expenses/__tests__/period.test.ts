import {
  addDays,
  groupByWeek,
  inPeriod,
  periodContaining,
  rangeLabel,
  sameSpanLastMonth,
  shiftPeriod,
  switchMode,
  weekStart,
} from '../period';
import type { Transaction } from '../types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function entry(id: string, date: string) {
  return { id, date, amount: 1, kind: 'expense' } as Transaction;
}

describe('date steps', () => {
  it('adds days across month and year ends, leap day included', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('finds the Monday of a week, Sunday belonging to the week before it', () => {
    expect(weekStart('2026-12-22')).toBe('2026-12-21'); // Tuesday
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // Monday itself
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // Sunday
  });
});

describe('periods', () => {
  it('builds a day, a Monday-to-Sunday week and a whole month', () => {
    expect(periodContaining('day', '2026-12-22')).toEqual({ mode: 'day', start: '2026-12-22', end: '2026-12-22' });
    expect(periodContaining('week', '2026-12-22')).toEqual({ mode: 'week', start: '2026-12-21', end: '2026-12-27' });
    expect(periodContaining('month', '2028-02-10')).toEqual({ mode: 'month', start: '2028-02-01', end: '2028-02-29' });
  });

  it('steps a week across the year end and a month from the 31st', () => {
    expect(shiftPeriod(periodContaining('week', '2026-12-30'), 1).start).toBe('2027-01-04');
    expect(shiftPeriod(periodContaining('month', '2026-01-31'), 1)).toMatchObject({
      start: '2026-02-01',
      end: '2026-02-28',
    });
    expect(shiftPeriod(periodContaining('day', '2026-03-01'), -1).start).toBe('2026-02-28');
  });

  it('checks membership with inclusive ends', () => {
    const week = periodContaining('week', '2026-12-22');
    expect(inPeriod('2026-12-21', week)).toBe(true);
    expect(inPeriod('2026-12-27', week)).toBe(true);
    expect(inPeriod('2026-12-28', week)).toBe(false);
  });

  it('switches mode around the last day you were looking at, never past today', () => {
    const november = periodContaining('month', '2026-11-05');
    expect(switchMode(november, 'week', '2026-12-22').start).toBe('2026-11-30');
    const thisMonth = periodContaining('month', '2026-12-22');
    expect(switchMode(thisMonth, 'day', '2026-12-22').start).toBe('2026-12-22');
  });
});

describe('rangeLabel', () => {
  it('shortens a range inside one month and spells out one across two', () => {
    expect(rangeLabel('2026-12-14', '2026-12-20', MONTHS)).toBe('14 – 20 Dec');
    expect(rangeLabel('2026-12-28', '2027-01-03', MONTHS)).toBe('28 Dec – 3 Jan');
    expect(rangeLabel('2026-12-01', '2026-12-01', MONTHS)).toBe('1 Dec');
  });
});

describe('groupByWeek', () => {
  it('cuts newest-first rows into weeks clipped to the month', () => {
    const december = periodContaining('month', '2026-12-01');
    const groups = groupByWeek(
      [entry('a', '2026-12-22'), entry('b', '2026-12-21'), entry('c', '2026-12-20'), entry('d', '2026-12-01')],
      december,
    );
    expect(groups.map((group) => [group.start, group.end, group.data.map((item) => item.id)])).toEqual([
      ['2026-12-21', '2026-12-27', ['a', 'b']],
      ['2026-12-14', '2026-12-20', ['c']],
      // 1 Dec 2026 is a Tuesday: its week starts on 30 Nov, the group starts on the 1st.
      ['2026-12-01', '2026-12-06', ['d']],
    ]);
  });
});

describe('sameSpanLastMonth', () => {
  it('compares this month so far with the same days of last month, clipped to its length', () => {
    expect(sameSpanLastMonth('2026-12-22')).toMatchObject({ start: '2026-11-01', end: '2026-11-22' });
    expect(sameSpanLastMonth('2027-03-31')).toMatchObject({ start: '2027-02-01', end: '2027-02-28' });
    expect(sameSpanLastMonth('2027-01-05')).toMatchObject({ start: '2026-12-01', end: '2026-12-05' });
  });
});
