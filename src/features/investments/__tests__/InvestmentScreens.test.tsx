/**
 * Investments end to end (lesson 54): real store, selectors and math; only the
 * services, today and navigation are mocked. The list shows value and gain,
 * the holding form stamps today on a new value, the entry form tags a SIP, and
 * the value counts in net worth.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { addExpense } from '@/features/expenses/expensesService';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import { selectTotalNetWorth } from '@/features/loans/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { updateHolding } from '../investmentsService';
import { holdingsLive } from '../investmentsSlice';
import { AddEditHoldingScreen } from '../screens/AddEditHoldingScreen';
import { InvestmentsScreen } from '../screens/InvestmentsScreen';
import type { Holding } from '../types';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('../investmentsService', () => ({
  ...jest.requireActual('../investmentsService'),
  updateHolding: jest.fn(async (_uid: string, update: { id: string }) => update.id),
}));
jest.mock('@/features/expenses/expensesService', () => ({
  ...jest.requireActual('@/features/expenses/expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

const fund: Holding = {
  id: 'nifty',
  name: 'Nifty index fund',
  type: 'mutualFund',
  startingInvested: 50000,
  currentValue: 66000,
  valueDate: '2026-12-20',
  note: '',
  closed: false,
  createdAt: '2026-09-01T00:00:00.000Z',
  updatedAt: '',
};

function makeStore() {
  const store = seedStore({
    accounts: [account('bank', 'bank', 100000, 'Bank')],
    transactions: [
      transaction({
        id: 'sip',
        amount: 10000,
        category: 'investment',
        date: '2026-12-05',
        accountId: 'bank',
        holdingId: 'nifty',
      }),
    ],
  });
  store.dispatch(holdingsLive.received([fund]));
  return store;
}

describe('InvestmentsScreen', () => {
  it('shows what the holdings are worth, what went in and the gain', async () => {
    const navigation = { navigate: jest.fn(), setOptions: jest.fn() } as unknown as NativeStackScreenProps<
      RootStackParamList,
      'Investments'
    >['navigation'];
    await renderWithProviders(
      <InvestmentsScreen navigation={navigation} route={{ key: 'k', name: 'Investments' }} />,
      makeStore(),
    );
    expect(screen.getAllByText('₹66,000.00').length).toBeGreaterThan(0);
    expect(screen.getByText('₹60,000.00 put in · +₹6,000.00 (+10%)')).toBeTruthy();
    expect(screen.getByText('Nifty index fund')).toBeTruthy();
  });

  it('counts the value in net worth (the SIP left the bank and lives in the fund)', () => {
    // Bank 1,00,000 − 10,000 SIP = 90,000, plus the fund worth 66,000.
    expect(selectTotalNetWorth(makeStore().getState(), '2026-12-24')).toBe(156000);
  });
});

describe('AddEditHoldingScreen', () => {
  it('stamps today on a new value and shows the gain', async () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() } as unknown as NativeStackScreenProps<
      RootStackParamList,
      'AddEditHolding'
    >['navigation'];
    await renderWithProviders(
      <AddEditHoldingScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditHolding', params: { holdingId: 'nifty' } }}
      />,
      makeStore(),
    );
    expect(screen.getByText('+₹6,000.00 (+10%)')).toBeTruthy();
    await fireEvent.changeText(screen.getByDisplayValue('66000'), '70000');
    await fireEvent.press(screen.getByText('Save changes'));
    expect(updateHolding).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        id: 'nifty',
        changes: expect.objectContaining({ currentValue: 70000, valueDate: '2026-12-24' }),
      }),
    );
  });
});

describe('the entry form', () => {
  it('opens "Add money" as an investment entry tagged with the holding', async () => {
    const navigation = {
      goBack: jest.fn(),
      setOptions: jest.fn(),
      replace: jest.fn(),
    } as unknown as NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>['navigation'];
    await renderWithProviders(
      <AddEditExpenseScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditExpense', params: { holdingId: 'nifty' } }}
      />,
      makeStore(),
    );
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '5000');
    await fireEvent.press(screen.getByText('Add expense'));
    expect(addExpense).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ amount: 5000, category: 'investment', holdingId: 'nifty' }),
    );
  });
});
