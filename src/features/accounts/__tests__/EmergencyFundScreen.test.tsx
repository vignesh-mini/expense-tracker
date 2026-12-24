/**
 * The emergency fund meter on screen (lesson 50): real store and selectors,
 * only today and the account service are mocked. The target switch changes
 * the meter; the account form saves "not emergency money".
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { addAccount } from '../accountsService';
import { AddEditAccountScreen } from '../screens/AddEditAccountScreen';
import { EmergencyFundScreen } from '../screens/EmergencyFundScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('../accountsService', () => ({
  ...jest.requireActual('../accountsService'),
  addAccount: jest.fn(async (_uid: string, input: object) => ({ id: 'new', createdAt: '', updatedAt: '', ...input })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type Props = NativeStackScreenProps<RootStackParamList, 'EmergencyFund'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditAccount'>;

describe('EmergencyFundScreen', () => {
  it('shows the months covered and moves with the target', async () => {
    const store = seedStore({
      accounts: [
        account('bank', 'bank', 120000, 'Bank'),
        { ...account('fd', 'bank', 500000, 'FD'), emergency: false },
        account('card', 'card', 0, 'Card'),
      ],
      // ₹20,000 of living in each of Sep, Oct, Nov, all from the card (the bank stays at 1,20,000)
      transactions: ['2026-09-10', '2026-10-10', '2026-11-10'].map((date, i) =>
        transaction({ id: `s${i}`, amount: 20000, category: 'food', date, accountId: 'card' }),
      ),
    });
    const navigation = { navigate: jest.fn() } as unknown as Props['navigation'];
    await renderWithProviders(
      <EmergencyFundScreen navigation={navigation} route={{ key: 'k', name: 'EmergencyFund' } as Props['route']} />,
      store,
    );
    // The hero and the target chip both read "6 months" here.
    expect(screen.getAllByText('6 months')).toHaveLength(2);
    expect(screen.getByText('6 months covered. Well done')).toBeTruthy();
    expect(screen.queryByText('FD')).toBeNull(); // switched off
    await fireEvent.press(screen.getByText('12 months'));
    expect(store.getState().emergency.target).toBe(12);
    expect(screen.getByText('₹1,20,000.00 more to reach 12 months')).toBeTruthy();
  });
});

describe('AddEditAccountScreen emergency switch', () => {
  it('saves an account switched off as not emergency money', async () => {
    const navigation = { goBack: jest.fn() } as unknown as FormProps['navigation'];
    await renderWithProviders(
      <AddEditAccountScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditAccount', params: { type: 'bank' } } as FormProps['route']}
      />,
    );
    await fireEvent.changeText(screen.getByPlaceholderText('e.g. SBI savings, Wallet cash'), 'SBI FD');
    await fireEvent.press(screen.getByText('Counts as emergency money'));
    await fireEvent.press(screen.getByText('Add account'));
    expect(addAccount).toHaveBeenCalledWith('u1', expect.objectContaining({ name: 'SBI FD', emergency: false }));
  });
});
