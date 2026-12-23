/**
 * Quick picks on the real Add form (lesson 39): a chip FILLS the form and
 * gets out of the way; only Save writes, with the pick's name, amount,
 * category and account. Only the Firestore service call is mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { daysAgoISO, formatCurrency } from '@/utils/format';
import { addExpense } from '../expensesService';
import { AddEditExpenseScreen } from '../screens/AddEditExpenseScreen';

jest.mock('../expensesService', () => ({
  ...jest.requireActual('../expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

async function setup() {
  const navigation = { goBack: jest.fn(), setOptions: jest.fn(), replace: jest.fn() } as unknown as Props['navigation'];
  const tea = (id: string, days: number) =>
    transaction({ id, title: 'Tea', amount: 20, category: 'food', accountId: 'cash', date: daysAgoISO(days) });
  const store = seedStore({
    accounts: [account('bank', 'bank', 0, 'Bank'), account('cash', 'cash', 0, 'Cash')],
    transactions: [tea('t1', 1), tea('t2', 3)],
  });
  await renderWithProviders(
    <AddEditExpenseScreen navigation={navigation} route={{ key: 'k', name: 'AddEditExpense' } as Props['route']} />,
    store,
  );
}

beforeEach(() => jest.mocked(addExpense).mockClear());

describe('quick picks on the Add form', () => {
  it('fills the form from a chip, hides the chips, and saves only on Save', async () => {
    await setup();
    expect(screen.getByText('You often add')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText(`Fill in Tea, ${formatCurrency(20)}`));
    expect(screen.getByDisplayValue('20')).toBeTruthy();
    expect(screen.getByDisplayValue('Tea')).toBeTruthy();
    expect(screen.queryByText('You often add')).toBeNull();
    expect(addExpense).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Add expense'));
    expect(addExpense).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ title: 'Tea', amount: 20, category: 'food', accountId: 'cash' }),
    );
  });
});
