/**
 * The phase B glue (lesson 40), with the native module replaced by mocking
 * its ONE wrapper, services/smsReader: the queue is cleaned and loaded into
 * the store, and an SMS opened from its notification lands in the Add form
 * prefilled, carrying its queue id so saving can clear it.
 */
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { account, seedStore, transaction } from '@/test-utils/render';
import * as reader from '@/services/smsReader';
import { useBankSms } from '../useBankSms';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));
jest.mock('@/services/smsReader', () => ({
  smsReaderAvailable: true,
  isSmsReadingOn: jest.fn(() => true),
  configureSmsTexts: jest.fn(),
  loadSmsInbox: jest.fn(),
  dismissSms: jest.fn(),
  consumeSmsOpenRequest: jest.fn(() => null),
  onSmsOpened: jest.fn(() => () => {}),
}));
const mocked = jest.mocked(reader);

const JIO = {
  id: 'jio',
  sender: 'VM-INDBNK-S',
  body: 'Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.',
  receivedAt: 0,
};
const PARKING = {
  id: 'parking',
  sender: 'VM-INDBNK-S',
  body: 'Sent Rs.15.00 from A/c *1823 on 15-12-26 to Urapakkam Bike Parking.RRN 634914656815.',
  receivedAt: 0,
};
const STATEMENT = {
  id: 'statement',
  sender: 'VA-BOBONE-S',
  body: 'Your card statement has been generated. Clear your dues before 2027-01-04.',
  receivedAt: 0,
};

function setup() {
  const store = seedStore({
    accounts: [{ ...account('indian', 'bank', 0, 'INDIAN'), lastDigits: '1823' }],
    transactions: [transaction({ id: 'parked', amount: 15, smsRef: '634914656815' })],
  });
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  return { store, wrapper };
}

beforeEach(() => {
  jest.clearAllMocks();
  mocked.loadSmsInbox.mockResolvedValue([JIO, PARKING, STATEMENT]);
});

describe('useBankSms', () => {
  it('loads the waiting SMS, dropping the statement and the one already entered', async () => {
    const { store, wrapper } = setup();
    await renderHook(() => useBankSms(), { wrapper });
    await act(async () => {});
    expect(store.getState().smsInbox.items.map((item) => item.id)).toEqual(['jio']);
    expect(mocked.dismissSms).toHaveBeenCalledWith('parking');
    expect(mocked.dismissSms).toHaveBeenCalledWith('statement');
    expect(mocked.configureSmsTexts).toHaveBeenCalledWith(expect.objectContaining({ add: 'Add' }));
  });

  it('opens the Add form prefilled when the app was launched from an SMS notification', async () => {
    mocked.consumeSmsOpenRequest.mockReturnValueOnce('jio');
    const { wrapper } = setup();
    await renderHook(() => useBankSms(), { wrapper });
    await act(async () => {});
    expect(mockNavigate).toHaveBeenCalledWith('AddEditExpense', {
      smsId: 'jio',
      sms: expect.objectContaining({ title: 'Jio', amount: 239, accountId: 'indian', smsRef: '672025613061' }),
    });
  });
});
