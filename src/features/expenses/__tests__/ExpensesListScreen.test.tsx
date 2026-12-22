/**
 * The Expenses tab's Day / Week / Month switch and the "Not synced" mark
 * (lesson 33). Dates are relative to the real today, so the test holds on
 * any day it runs: one entry today, one exactly 40 days ago.
 */
import { fireEvent, screen, within } from '@testing-library/react-native';
import { daysAgoISO, todayISO } from '@/utils/format';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { ExpenseItem } from '../components/ExpenseItem';
import { ExpensesListScreen } from '../screens/ExpensesListScreen';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn() }),
}));

const today = transaction({ id: 'today', title: 'Tea', amount: 20, date: todayISO() });
const old = transaction({ id: 'old', title: 'Rent', amount: 9000, date: daysAgoISO(40) });

async function setup(pendingIds: string[] = []) {
  await renderWithProviders(<ExpensesListScreen />, seedStore({ transactions: [today, old], pendingIds }));
}

describe('ExpensesListScreen periods', () => {
  it('opens on this month, grouped by weeks', async () => {
    await setup();
    expect(screen.getByText(/^Spent in /)).toBeTruthy();
    expect(screen.getByText('Weeks')).toBeTruthy();
    // 40 days ago is never in this month.
    expect(screen.queryByText('Rent')).toBeNull();
  });

  it('switches to this week and to today, each with its own groupings', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Week'));
    expect(screen.getByText(/^Spent this week · /)).toBeTruthy();
    expect(screen.queryByText('Weeks')).toBeNull();
    await fireEvent.press(screen.getByText('Day'));
    expect(screen.getByText('Spent today')).toBeTruthy();
    expect(screen.getByText('List')).toBeTruthy();
    expect(screen.getByText('Tea')).toBeTruthy();
  });

  it('steps back a day with the arrow and offers the way back', async () => {
    await setup();
    await fireEvent.press(screen.getByText('Day'));
    await fireEvent.press(screen.getByLabelText('Previous day'));
    expect(screen.getByText('Spent yesterday')).toBeTruthy();
    expect(screen.getByText('Back to today')).toBeTruthy();
  });
});

describe('ExpenseItem sync mark', () => {
  it('marks an entry the server has not confirmed, and only that one', async () => {
    await renderWithProviders(
      <>
        <ExpenseItem expense={today} onPress={jest.fn()} />
        <ExpenseItem expense={old} onPress={jest.fn()} />
      </>,
      seedStore({ transactions: [today, old], pendingIds: ['today'] }),
    );
    const marks = screen.getAllByText(/Not synced/);
    expect(marks).toHaveLength(1);
    expect(within(screen.getByLabelText(/^Tea, /)).getByText(/Not synced/)).toBeTruthy();
  });
});
