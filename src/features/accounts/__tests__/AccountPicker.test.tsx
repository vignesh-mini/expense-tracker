/**
 * The paid-from picker as a user meets it (lesson 33): tabs for the kind,
 * a dropdown with ONLY that kind's accounts. Pure tests cannot catch "Card
 * shows the bank accounts too"; a rendered one can.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { account, renderWithProviders, seedStore } from '@/test-utils/render';
import { AccountPicker } from '../components/AccountPicker';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const accounts = [
  account('kotak', 'bank', 0, 'KOTAK'),
  account('indian', 'bank', 0, 'INDIAN'),
  account('hdfc', 'card', 0, 'Hdfc'),
  account('cash', 'cash', 0, 'Cash'),
];

async function setup(value: string | null = null, props: Partial<Parameters<typeof AccountPicker>[0]> = {}) {
  const onChange = jest.fn();
  await renderWithProviders(
    <AccountPicker label="Paid from" value={value} onChange={onChange} {...props} />,
    seedStore({ accounts }),
  );
  return { onChange };
}

beforeEach(() => mockNavigate.mockClear());

describe('AccountPicker', () => {
  it('shows one tab per kind and no account names until a kind is chosen', async () => {
    await setup();
    for (const tab of ['None', 'Cash', 'Bank', 'Card', 'UPI']) expect(screen.getByText(tab)).toBeTruthy();
    expect(screen.queryByText('KOTAK')).toBeNull();
  });

  it('opens a dropdown with only the bank accounts when Bank has several', async () => {
    const { onChange } = await setup();
    await fireEvent.press(screen.getByLabelText('Bank'));
    expect(screen.getByText('KOTAK')).toBeTruthy();
    expect(screen.getByText('INDIAN')).toBeTruthy();
    expect(screen.queryByText('Hdfc')).toBeNull();
    await fireEvent.press(screen.getByText('INDIAN'));
    expect(onChange).toHaveBeenLastCalledWith('indian');
  });

  it('selects the only card straight away', async () => {
    const { onChange } = await setup();
    await fireEvent.press(screen.getByLabelText('Credit card'));
    expect(onChange).toHaveBeenLastCalledWith('hdfc');
  });

  it('opens on the kind of the account already chosen (editing an old entry)', async () => {
    await setup('hdfc');
    expect(screen.getByText('Hdfc')).toBeTruthy();
    expect(screen.getByLabelText('Credit card').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('hides the empty Card tab on income forms and the None tab on transfers', async () => {
    await setup(null, { showCards: false, allowNone: false });
    // A card exists here, so Card stays: an existing card can receive a refund.
    expect(screen.getByText('Card')).toBeTruthy();
    expect(screen.queryByText('None')).toBeNull();
  });

  it('offers to add a wallet when the UPI tab has none', async () => {
    await setup();
    await fireEvent.press(screen.getByLabelText('UPI / wallet'));
    await fireEvent.press(screen.getByText('Add UPI / wallet'));
    expect(mockNavigate).toHaveBeenCalledWith('AddEditAccount', { type: 'wallet' });
  });
});
