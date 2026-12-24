/**
 * The last step of an SMS entry (lesson 40): the Add form opens with the
 * draft, shows no quick picks over it, and Save writes the bank reference
 * with the entry, which is what turns the SMS card into "Already added".
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { addExpense } from '@/features/expenses/expensesService';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore } from '@/test-utils/render';
import type { SmsDraft } from '../smsDraft';

jest.mock('@/features/expenses/expensesService', () => ({
  ...jest.requireActual('@/features/expenses/expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

const jio: SmsDraft = {
  kind: 'expense',
  title: 'Jio',
  amount: 239,
  category: 'bills',
  accountId: 'indian',
  toAccountId: null,
  date: '2026-12-20',
  note: 'Ref 672025613061',
  smsRef: '672025613061',
  smsPayee: 'JIO MOBILITY',
};

it('opens with the SMS draft and saves it with its bank reference and raw payee', async () => {
  const navigation = { goBack: jest.fn(), setOptions: jest.fn(), replace: jest.fn() } as unknown as Props['navigation'];
  await renderWithProviders(
    <AddEditExpenseScreen
      navigation={navigation}
      route={{ key: 'k', name: 'AddEditExpense', params: { sms: jio } } as Props['route']}
    />,
    seedStore({ accounts: [account('indian', 'bank', 0, 'INDIAN')] }),
  );
  expect(screen.getByDisplayValue('239')).toBeTruthy();
  expect(screen.getByDisplayValue('Jio')).toBeTruthy();
  expect(screen.queryByText('You often add')).toBeNull();

  await fireEvent.press(screen.getByText('Add expense'));
  expect(addExpense).toHaveBeenCalledWith(
    'u1',
    expect.objectContaining({
      title: 'Jio',
      amount: 239,
      category: 'bills',
      accountId: 'indian',
      date: '2026-12-20',
      smsRef: '672025613061',
      smsPayee: 'JIO MOBILITY', // phase C: kept even though the title says Jio
    }),
  );
});
