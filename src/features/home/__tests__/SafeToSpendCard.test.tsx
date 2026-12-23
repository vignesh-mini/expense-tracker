/**
 * The Safe to spend card's words (lesson 37). The numbers are tested in
 * safeToSpend.test.ts; this checks what the user READS: going over today's
 * share is said in words, a month with nothing left says so, the forecast
 * waits for a week, and the eye on Home masks every amount here too.
 */
import { screen } from '@testing-library/react-native';
import { formatCurrency } from '@/utils/format';
import { renderWithProviders } from '@/test-utils/render';
import { SafeToSpendCard } from '../components/SafeToSpendCard';
import type { SafeToSpend } from '../safeToSpend';

const base: SafeToSpend = {
  basis: 'budget',
  base: 30000,
  spent: 12000,
  spentToday: 2000,
  bills: 12000,
  available: 6000,
  daysLeft: 9,
  perDay: 888,
  leftToday: -1112,
  forecast: { projected: 28174, margin: 1826 },
};

const render = (safe: SafeToSpend, money: (n: number) => string = formatCurrency) =>
  renderWithProviders(<SafeToSpendCard safe={safe} money={money} onPress={jest.fn()} />);

describe('SafeToSpendCard', () => {
  it('says in words when today went over its share, with the share and the bills', async () => {
    await render(base);
    expect(screen.getByText(`${formatCurrency(1112)} over today's share`)).toBeTruthy();
    expect(
      screen.getByText(
        `${formatCurrency(888)} a day for the next 9 days · ${formatCurrency(12000)} in bills still due`,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(`On pace to spend ${formatCurrency(28174)}, ${formatCurrency(1826)} to spare`),
    ).toBeTruthy();
  });

  it('says when nothing is left and when the forecast is not ready yet', async () => {
    await render({ ...base, available: -500, perDay: 0, leftToday: 0, bills: 0, forecast: null });
    expect(screen.getByText('Nothing left for this month')).toBeTruthy();
    expect(screen.getByText('The forecast starts on day 7, after a week of spending')).toBeTruthy();
  });

  it('masks every amount when Home hides amounts', async () => {
    await render({ ...base, leftToday: 400 }, () => '₹ ••••••');
    expect(screen.queryByText(/888|400|12,000/)).toBeNull();
  });
});
