/**
 * The fuel log end to end (lesson 52): the screen shows cost per km and
 * mileage per vehicle; the form saves a petrol entry's reading, litres and
 * vehicle. Real store and maths; only the service, today and navigation are mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { addExpense } from '@/features/expenses/expensesService';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { FuelScreen } from '../screens/FuelScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('@/features/expenses/expensesService', () => ({
  ...jest.requireActual('@/features/expenses/expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type FuelProps = NativeStackScreenProps<RootStackParamList, 'Fuel'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

const petrol = (id: string, amount: number, litres: number, odometer: number, date: string, vehicle: string) =>
  transaction({ id, title: 'Petrol', category: 'petrol', amount, litres, odometer, date, vehicle });

const fills = [
  petrol('b1', 500, 5, 10000, '2026-10-01', 'Bike'),
  petrol('b2', 400, 4, 10200, '2026-10-15', 'Bike'),
  petrol('c1', 3000, 30, 40000, '2026-11-20', 'Car'),
  petrol('c2', 2000, 20, 40300, '2026-12-05', 'Car'),
];

describe('FuelScreen', () => {
  it('shows the latest vehicle first and switches to another', async () => {
    const navigation = { navigate: jest.fn() } as unknown as FuelProps['navigation'];
    await renderWithProviders(
      <FuelScreen navigation={navigation} route={{ key: 'k', name: 'Fuel' } as FuelProps['route']} />,
      seedStore({ transactions: fills }),
    );
    expect(screen.getByText('Car · Cost per km')).toBeTruthy();
    expect(screen.getByText('₹6.67 / km')).toBeTruthy();
    expect(screen.getByText('15 km/l')).toBeTruthy();
    await fireEvent.press(screen.getByText('Bike'));
    expect(screen.getByText('₹2.00 / km')).toBeTruthy();
    expect(screen.getByText('50 km/l')).toBeTruthy();
  });
});

describe('fuel fields on the form', () => {
  it('saves the reading, litres and a vehicle picked from the chips', async () => {
    const navigation = {
      goBack: jest.fn(),
      setOptions: jest.fn(),
      replace: jest.fn(),
    } as unknown as FormProps['navigation'];
    const quick = {
      kind: 'expense' as const,
      title: 'Petrol',
      amount: 450,
      category: 'petrol',
      accountId: 'bank',
      toAccountId: null,
      date: '2026-12-24',
      note: '',
      smsRef: null,
      smsPayee: null,
    };
    await renderWithProviders(
      <AddEditExpenseScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditExpense', params: { quick } } as FormProps['route']}
      />,
      seedStore({ accounts: [account('bank', 'bank', 0, 'Bank')], transactions: fills }),
    );
    await fireEvent.changeText(screen.getByPlaceholderText('12500'), '10350');
    await fireEvent.changeText(screen.getByPlaceholderText('4.5'), '4.5');
    await fireEvent.press(screen.getByLabelText('Vehicle (optional): Bike'));
    await fireEvent.press(screen.getByText('Add expense'));
    expect(addExpense).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ category: 'petrol', odometer: 10350, litres: 4.5, vehicle: 'Bike' }),
    );
  });
});
