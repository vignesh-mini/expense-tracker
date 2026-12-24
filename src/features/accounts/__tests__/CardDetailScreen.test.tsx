/**
 * Card cycles end to end (lesson 41): the account form saves the billing days,
 * and the card screen turns the same transactions into a bill with a Pay
 * button. Only the Firestore service and "today" are mocked, so the screens,
 * the selectors and cardCycle.ts are the real ones.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { addAccount } from '../accountsService';
import type { Account } from '../types';
import { AddEditAccountScreen } from '../screens/AddEditAccountScreen';
import { CardDetailScreen } from '../screens/CardDetailScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-05' }));
jest.mock('../accountsService', () => ({
  ...jest.requireActual('../accountsService'),
  addAccount: jest.fn(async (_uid: string, input: object) => ({ id: 'new', createdAt: '', updatedAt: '', ...input })),
}));
// The unsaved-changes guard needs a navigator; here it only has to exist.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type DetailProps = NativeStackScreenProps<RootStackParamList, 'CardDetail'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditAccount'>;

const hdfc: Account = { ...account('hdfc', 'card', 0, 'HDFC'), statementDay: 25, dueDay: 14, creditLimit: 100000 };

async function showCard(card = hdfc) {
  const navigate = jest.fn();
  const navigation = { navigate, setOptions: jest.fn() } as unknown as DetailProps['navigation'];
  const store = seedStore({
    accounts: [card, account('bank', 'bank', 50000, 'Bank')],
    transactions: [
      transaction({ id: 'old', amount: 5000, date: '2026-11-20', accountId: 'hdfc', title: 'Flight' }),
      transaction({ id: 'new', amount: 2500, date: '2026-11-28', accountId: 'hdfc', title: 'Petrol' }),
      transaction({
        id: 'paid',
        kind: 'transfer',
        amount: 2000,
        date: '2026-12-01',
        accountId: 'bank',
        toAccountId: 'hdfc',
        category: 'transfer',
        title: 'HDFC bill',
      }),
    ],
  });
  await renderWithProviders(
    <CardDetailScreen
      navigation={navigation}
      route={{ key: 'k', name: 'CardDetail', params: { accountId: card.id } } as DetailProps['route']}
    />,
    store,
  );
  return { navigate };
}

describe('CardDetailScreen', () => {
  it('shows the statement still to pay and pays exactly that', async () => {
    const { navigate } = await showCard();
    // Statement of 25 Nov owed 5,000; 2,000 is paid; due 14 Dec, 9 days from the 5th.
    expect(screen.getByText('₹3,000.00')).toBeTruthy();
    expect(screen.getByText('due in 9 days')).toBeTruthy();
    expect(screen.getByText('Spent so far')).toBeTruthy();
    expect(screen.getByText('₹2,500.00')).toBeTruthy(); // this cycle: the petrol only
    expect(screen.getByText('Petrol')).toBeTruthy();
    expect(screen.queryByText('Flight')).toBeNull(); // last cycle's charge is on the bill, not in the list
    await fireEvent.press(screen.getByText('Pay bill'));
    expect(navigate).toHaveBeenCalledWith('AddEditExpense', { payCardId: 'hdfc', payAmount: 3000 });
  });

  it('asks for the billing days when they are not set', async () => {
    const { navigate } = await showCard({ ...hdfc, statementDay: null, dueDay: null });
    expect(screen.queryByText('Bill to pay')).toBeNull();
    await fireEvent.press(screen.getByText('Add billing days'));
    expect(navigate).toHaveBeenCalledWith('AddEditAccount', { accountId: 'hdfc' });
  });
});

describe('AddEditAccountScreen billing days', () => {
  async function showForm() {
    const navigation = { goBack: jest.fn() } as unknown as FormProps['navigation'];
    await renderWithProviders(
      <AddEditAccountScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditAccount', params: { type: 'card' } } as FormProps['route']}
      />,
    );
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. SBI savings, Wallet cash'), 'HDFC');
  }

  beforeEach(() => jest.mocked(addAccount).mockClear());

  it('saves the statement day, due day and limit of a new card', async () => {
    await showForm();
    await fireEvent.changeText(screen.getByPlaceholderText('25'), '25');
    await fireEvent.changeText(screen.getByPlaceholderText('14'), '14');
    await fireEvent.changeText(screen.getByPlaceholderText('100000'), '150000');
    await fireEvent.press(screen.getByText('Add account'));
    expect(addAccount).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ type: 'card', statementDay: 25, dueDay: 14, creditLimit: 150000 }),
    );
  });

  it('refuses a day that is not in a month', async () => {
    await showForm();
    await fireEvent.changeText(screen.getByPlaceholderText('25'), '35');
    await fireEvent.press(screen.getByText('Add account'));
    expect(screen.getByText('A day from 1 to 31')).toBeTruthy();
    expect(addAccount).not.toHaveBeenCalled();
  });
});
