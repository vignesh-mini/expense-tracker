/**
 * Tax saving end to end (lesson 48): the screen fills each section from the
 * tagged entries and tags a suggestion in one tap; the form offers the tag
 * for a likely entry and saves it. Only the expense service and today are mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { addExpense, updateExpense } from '@/features/expenses/expensesService';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { TaxScreen } from '../screens/TaxScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('@/features/expenses/expensesService', () => ({
  ...jest.requireActual('@/features/expenses/expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
  updateExpense: jest.fn(async (_uid: string, update: { id: string; changes: object }) => ({
    id: update.id,
    changes: { ...update.changes, updatedAt: '' },
  })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type TaxProps = NativeStackScreenProps<RootStackParamList, 'Tax'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

describe('TaxScreen', () => {
  it('fills the sections for this financial year and tags a suggestion', async () => {
    const store = seedStore({
      transactions: [
        transaction({
          id: 'ppf',
          title: 'PPF',
          amount: 100000,
          category: 'investment',
          taxSection: '80C',
          date: '2026-05-01',
        }),
        transaction({
          id: 'old',
          title: 'PPF',
          amount: 150000,
          category: 'investment',
          taxSection: '80C',
          date: '2026-03-01',
        }),
        transaction({ id: 'lic', title: 'LIC premium', amount: 12000, category: 'bills', date: '2026-08-01' }),
      ],
    });
    const navigation = { navigate: jest.fn() } as unknown as TaxProps['navigation'];
    await renderWithProviders(
      <TaxScreen navigation={navigation} route={{ key: 'k', name: 'Tax' } as TaxProps['route']} />,
      store,
    );

    expect(screen.getByText('FY 2026-27')).toBeTruthy();
    // Room: 50,000 (80C) + 25,000 (80D) + 50,000 (NPS); last year's PPF does not count.
    expect(screen.getByText('₹1,25,000.00')).toBeTruthy();
    expect(screen.getByText('₹1,00,000.00 of ₹1,50,000.00')).toBeTruthy();
    expect(screen.getByText('97 days left to invest, until 31 March')).toBeTruthy();

    await fireEvent.press(screen.getByText('Tag 80C'));
    expect(updateExpense).toHaveBeenCalledWith('u1', { id: 'lic', changes: { taxSection: '80C' } });
  });
});

describe('the form', () => {
  it('offers Tax saving for an investment and saves the section', async () => {
    const navigation = {
      goBack: jest.fn(),
      setOptions: jest.fn(),
      replace: jest.fn(),
    } as unknown as FormProps['navigation'];
    await renderWithProviders(
      <AddEditExpenseScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditExpense', params: { goalId: undefined } } as FormProps['route']}
      />,
      seedStore({ accounts: [account('bank', 'bank', 0, 'Bank')] }),
    );
    // A plain food expense does not ask; typing a tax-like name does.
    expect(screen.queryByLabelText('Tax saving: 80C')).toBeNull();
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '5000');
    await fireEvent.changeText(screen.getByLabelText('Lunch with team'), 'ELSS SIP');
    await fireEvent.press(screen.getByLabelText('Tax saving: 80C'));
    await fireEvent.press(screen.getByText('Add expense'));
    expect(addExpense).toHaveBeenCalledWith('u1', expect.objectContaining({ title: 'ELSS SIP', taxSection: '80C' }));
  });
});
