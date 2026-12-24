/**
 * Quick add on Home (lesson 51): what was understood is shown before anything
 * is saved; Save writes it, Edit opens the full form with the same values.
 * Real store and parser; only the service, today and navigation are mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { account, renderWithProviders, seedStore } from '@/test-utils/render';
import { QuickAddBar } from '../components/QuickAddBar';
import { addExpense } from '../expensesService';

const mockNavigate = jest.fn();
jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('../expensesService', () => ({
  ...jest.requireActual('../expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

async function show() {
  await renderWithProviders(
    <QuickAddBar />,
    seedStore({ accounts: [account('bank', 'bank', 0, 'Bank'), account('cash', 'cash', 0, 'Cash')] }),
  );
}

beforeEach(() => {
  mockNavigate.mockClear();
  jest.mocked(addExpense).mockClear();
});

describe('QuickAddBar', () => {
  it('shows what it understood and saves it', async () => {
    await show();
    await fireEvent.changeText(screen.getByLabelText('Quick add'), 'tea 20 cash');
    expect(screen.getByText(/Expense · ₹20.00 · tea · Food & drinks · Cash/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(addExpense).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        kind: 'expense',
        title: 'tea',
        amount: 20,
        category: 'food',
        accountId: 'cash',
        date: '2026-12-24',
      }),
    );
    expect(screen.getByLabelText('Quick add').props.value).toBe('');
  });

  it('asks for an amount and never saves without one', async () => {
    await show();
    await fireEvent.changeText(screen.getByLabelText('Quick add'), 'tea at the stall');
    expect(screen.getByText(/Add an amount/)).toBeTruthy();
    expect(screen.queryByText('Save')).toBeNull();
  });

  it('opens the full form with the same values, the first account when none is named', async () => {
    await show();
    await fireEvent.changeText(screen.getByLabelText('Quick add'), 'movie 600 yesterday');
    await fireEvent.press(screen.getByText('Edit'));
    expect(mockNavigate).toHaveBeenCalledWith(
      'AddEditExpense',
      expect.objectContaining({
        quick: expect.objectContaining({ title: 'movie', amount: 600, accountId: 'bank', date: '2026-12-23' }),
      }),
    );
    expect(addExpense).not.toHaveBeenCalled();
  });
});
