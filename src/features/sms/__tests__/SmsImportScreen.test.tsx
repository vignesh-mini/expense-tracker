/**
 * Add from bank SMS as the user meets it (lesson 40): paste real messages,
 * see one card each, nothing saved until "Check & add" opens the form. No
 * service is mocked: this screen never writes.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { SmsImportScreen } from '../screens/SmsImportScreen';

// The cards navigate with the hook, like any component inside a screen.
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

type Props = NativeStackScreenProps<RootStackParamList, 'SmsImport'>;

const JIO =
  'Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.Avl Bal Rs.9490.14.Not you?SMS BLOCK to 9289592895-Indian Bank';
const PARKING =
  'Sent Rs.15.00 from A/c *1823 on 15-12-26 to Urapakkam Bike Parking.RRN 634914656815.Avl Bal Rs.13905.14.Not you?SMS BLOCK to 9289592895-Indian Bank';
const STATEMENT =
  'Your BOBCARD One Credit Card statement has been generated.Clear your dues before 2027-01-04 and ensure timely repayments.';
const UNKNOWN_CARD = 'Rs. 500.00 spent at Amazon on your HDFC Credit Card xx4421.';

async function setup() {
  mockNavigate.mockClear();
  const navigation = {} as Props['navigation'];
  const store = seedStore({
    accounts: [{ ...account('indian', 'bank', 0, 'INDIAN'), lastDigits: '1823' }],
    // Parking was already entered from its SMS earlier.
    transactions: [transaction({ id: 'parked', title: 'Parking', amount: 15, smsRef: '634914656815' })],
  });
  await renderWithProviders(
    <SmsImportScreen navigation={navigation} route={{ key: 'k', name: 'SmsImport' } as Props['route']} />,
    store,
  );
  await fireEvent.changeText(
    screen.getByLabelText('Paste bank SMS here'),
    [JIO, PARKING, STATEMENT, UNKNOWN_CARD].join('\n\n'),
  );
  return { navigate: mockNavigate };
}

describe('SmsImportScreen', () => {
  it('shows one card per message, skips the statement, and marks what was already added', async () => {
    await setup();
    expect(screen.getByText('Jio')).toBeTruthy();
    expect(screen.getByText(/Card statement, not a payment/)).toBeTruthy();
    expect(screen.getByText('✓ Already added')).toBeTruthy();
    expect(screen.getByText('••4421 is not linked to an account yet')).toBeTruthy();
  });

  it('opens the Add form prefilled, on the account the digits point to, without saving', async () => {
    const { navigate } = await setup();
    await fireEvent.press(screen.getAllByText('Check & add')[0]);
    expect(navigate).toHaveBeenCalledWith('AddEditExpense', {
      smsId: undefined, // pasted: nothing waiting on the phone to clear
      sms: expect.objectContaining({
        kind: 'expense',
        title: 'Jio',
        amount: 239,
        category: 'bills',
        accountId: 'indian',
        date: '2026-12-20',
        smsRef: '672025613061',
      }),
    });
  });
});
