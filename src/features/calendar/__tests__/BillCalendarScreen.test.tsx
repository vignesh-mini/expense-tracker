/**
 * The bill calendar on screen (lesson 46): a real store with two rules, the
 * real selectors and billCalendar.ts. Only "today" is pinned.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { recurringLive } from '@/features/recurring/recurringSlice';
import type { RecurringRule } from '@/features/recurring/types';
import type { RootStackParamList } from '@/navigation/types';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { BillCalendarScreen } from '../screens/BillCalendarScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-10' }));

type Props = NativeStackScreenProps<RootStackParamList, 'BillCalendar'>;

const base: RecurringRule = {
  id: 'rent',
  kind: 'expense',
  title: 'Rent',
  amount: 12000,
  category: 'bills',
  note: '',
  accountId: null,
  toAccountId: null,
  frequency: 'monthly',
  startDate: '2026-01-05',
  endDate: null,
  remindDaysBefore: 1,
  paused: false,
  mode: 'auto',
  loanId: null,
  goalId: null,
  lastGeneratedDate: null,
  lastReminderDate: null,
  createdAt: '',
  updatedAt: '',
};

async function show() {
  const navigate = jest.fn();
  const navigation = { navigate, setOptions: jest.fn(), setParams: jest.fn() } as unknown as Props['navigation'];
  const store = seedStore({
    transactions: [transaction({ id: 'r', title: 'Rent', amount: 12000, recurringId: 'rent', date: '2026-12-05' })],
  });
  store.dispatch(
    recurringLive.received([base, { ...base, id: 'net', title: 'Broadband', amount: 800, startDate: '2026-01-15' }]),
  );
  await renderWithProviders(
    <BillCalendarScreen navigation={navigation} route={{ key: 'k', name: 'BillCalendar' } as Props['route']} />,
    store,
  );
  return { navigate };
}

describe('BillCalendarScreen', () => {
  it('shows what is still to pay this month and every due', async () => {
    await show();
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByText('₹800.00')).toBeTruthy(); // rent is entered, broadband is not
    expect(screen.getByText('Rent')).toBeTruthy();
    expect(screen.getByText('Broadband')).toBeTruthy();
  });

  it('narrows the list to a tapped day and opens a due where it lives', async () => {
    const { navigate } = await show();
    await fireEvent.press(screen.getByLabelText('15 Dec, 1 due'));
    expect(screen.queryByText('Rent')).toBeNull();
    await fireEvent.press(screen.getByText('Broadband'));
    expect(navigate).toHaveBeenCalledWith('AddEditRecurring', { ruleId: 'net' });
  });
});
