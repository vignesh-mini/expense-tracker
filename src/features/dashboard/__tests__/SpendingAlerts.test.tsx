/**
 * Unusual spending end to end (lesson 47): the bell gets only what is NEW
 * after the first picture, and Insights lists what is unusual this month.
 * Real store and selectors; only "today" and navigation are mocked.
 */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { expensesLive } from '@/features/expenses/expensesSlice';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { DashboardScreen } from '../screens/DashboardScreen';
import { useSpendingAlerts } from '../useSpendingAlerts';

const mockNavigate = jest.fn();
jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-18' }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate, setOptions: jest.fn() }),
}));

// Food: ₹3,000 by the 18th in each of the last three months.
const history = ['2026-09', '2026-10', '2026-11'].flatMap((month, i) => [
  transaction({ id: `a${i}`, amount: 1000, category: 'food', date: `${month}-03` }),
  transaction({ id: `b${i}`, amount: 2000, category: 'food', date: `${month}-15` }),
]);
const december = [transaction({ id: 'd1', amount: 5000, category: 'food', date: '2026-12-10' })];

function Probe() {
  useSpendingAlerts();
  return null;
}

describe('useSpendingAlerts', () => {
  it('remembers the first picture silently and rings the bell once for something new', async () => {
    const store = seedStore({ transactions: history });
    await renderWithProviders(<Probe />, store);
    expect(store.getState().notifications.items).toHaveLength(0);

    await act(async () => {
      store.dispatch(expensesLive.received({ items: [...history, ...december], pendingIds: [] }));
    });
    const items = store.getState().notifications.items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ title: 'Unusual spending', tone: 'warning' });
    expect(items[0].body).toContain('Food & drinks is 67% above');

    // The same finding again (another entry elsewhere) is not news twice.
    await act(async () => {
      store.dispatch(
        expensesLive.received({
          items: [
            ...history,
            ...december,
            transaction({ id: 'x', amount: 50, category: 'fruits', date: '2026-12-11' }),
          ],
          pendingIds: [],
        }),
      );
    });
    expect(store.getState().notifications.items).toHaveLength(1);
  });
});

describe('Insights card', () => {
  it('lists what is unusual this month and opens the category', async () => {
    await renderWithProviders(<DashboardScreen />, seedStore({ transactions: [...history, ...december] }));
    expect(screen.getByText('Unusual this month')).toBeTruthy();
    expect(screen.getByText('+67%')).toBeTruthy();
    await fireEvent.press(screen.getByText('+67%'));
    expect(mockNavigate).toHaveBeenCalledWith('CategoryExpenses', { category: 'food', period: '2026-12' });
  });
});
