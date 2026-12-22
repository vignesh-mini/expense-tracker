/**
 * Set balances end to end (lesson 33): typed "balance now" -> the thunk ->
 * the opening balance handed to the service. Only the Firestore call is
 * mocked, so the test proves the screen, the thunk and `openingForBalance`
 * agree, including the card sign flip.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { setOpeningBalances } from '../accountsService';
import { SetBalancesScreen } from '../screens/SetBalancesScreen';

jest.mock('../accountsService', () => ({
  ...jest.requireActual('../accountsService'),
  setOpeningBalances: jest.fn(async () => {}),
}));
// The unsaved-changes guard needs a navigator; here it only has to exist.
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type Props = NativeStackScreenProps<RootStackParamList, 'SetBalances'>;

async function setup() {
  const goBack = jest.fn();
  const navigation = { goBack } as unknown as Props['navigation'];
  const store = seedStore({
    accounts: [account('kotak', 'bank', 0, 'KOTAK'), account('hdfc', 'card', 0, 'Hdfc')],
    transactions: [
      transaction({ id: 't1', amount: 186191.05, accountId: 'kotak' }),
      transaction({ id: 't2', amount: 2122, accountId: 'hdfc' }),
    ],
  });
  await renderWithProviders(
    <SetBalancesScreen navigation={navigation} route={{ key: 'k', name: 'SetBalances' } as Props['route']} />,
    store,
  );
  return { goBack };
}

beforeEach(() => jest.mocked(setOpeningBalances).mockClear());

describe('SetBalancesScreen', () => {
  it('shows what the app thinks each account holds, cards as owed', async () => {
    await setup();
    expect(screen.getByText('App shows -₹1,86,191.05')).toBeTruthy();
    expect(screen.getByText('App shows owed ₹2,122.00')).toBeTruthy();
  });

  it('turns "balance now" into opening balances, leaving blank accounts alone', async () => {
    const { goBack } = await setup();
    await fireEvent.changeText(screen.getByLabelText('KOTAK, balance now'), '25000');
    await fireEvent.press(screen.getByText('Save balance'));
    // 25,000 now after 1,86,191.05 went out means it started at 2,11,191.05.
    expect(setOpeningBalances).toHaveBeenCalledWith('u1', [{ id: 'kotak', openingBalance: 211191.05 }]);
    expect(goBack).toHaveBeenCalled();
  });

  it('reads a card field as what is owed: owing 500 now means it started 1,622 in credit', async () => {
    await setup();
    await fireEvent.changeText(screen.getByLabelText('Hdfc, amount owed now'), '500');
    await fireEvent.press(screen.getByText('Save balance'));
    expect(setOpeningBalances).toHaveBeenCalledWith('u1', [{ id: 'hdfc', openingBalance: 1622 }]);
  });
});
