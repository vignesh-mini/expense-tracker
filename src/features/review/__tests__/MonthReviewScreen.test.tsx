/**
 * The month review on screen (lesson 42): a real store fed with two months of
 * entries, the real selectors and monthReview.ts. Only "today" is pinned.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { MonthReviewScreen } from '../screens/MonthReviewScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-02' }));

type Props = NativeStackScreenProps<RootStackParamList, 'MonthReview'>;

async function show(month?: string) {
  const navigate = jest.fn();
  const setParams = jest.fn();
  const navigation = { navigate, setParams } as unknown as Props['navigation'];
  const store = seedStore({
    accounts: [account('bank', 'bank', 0, 'Bank')],
    transactions: [
      // October: 10,000 on living
      transaction({ id: 'o1', amount: 6000, category: 'food', date: '2026-10-05', accountId: 'bank' }),
      transaction({ id: 'o2', amount: 4000, category: 'shopping', date: '2026-10-12', accountId: 'bank' }),
      // November: 12,000 on living, 50,000 income
      transaction({ id: 'n1', amount: 5000, category: 'food', date: '2026-11-03', accountId: 'bank' }),
      transaction({ id: 'n2', title: 'Phone', amount: 7000, category: 'shopping', date: '2026-11-15' }),
      transaction({ id: 'n3', kind: 'income', amount: 50000, category: 'salary', date: '2026-11-01' }),
    ],
  });
  await renderWithProviders(
    <MonthReviewScreen
      navigation={navigation}
      route={{ key: 'k', name: 'MonthReview', params: month ? { month } : undefined } as Props['route']}
    />,
    store,
  );
  return { navigate, setParams };
}

describe('MonthReviewScreen', () => {
  it('opens on last month and compares it with the month before', async () => {
    await show();
    expect(screen.getByText('November 2026')).toBeTruthy();
    // The hero and the cash-flow card both show what living cost.
    expect(screen.getAllByText('₹12,000.00').length).toBeGreaterThan(0);
    expect(screen.getByText('₹2,000.00 more than October 2026 (+20%)')).toBeTruthy();
    expect(screen.getByText('You kept 76% of your income')).toBeTruthy();
  });

  it('names what went up most and the biggest expense', async () => {
    const { navigate } = await show('2026-11');
    expect(screen.getByText('Went up most')).toBeTruthy();
    expect(screen.getByText('+₹3,000.00')).toBeTruthy(); // shopping 4,000 → 7,000
    expect(screen.getByText('Came down most')).toBeTruthy(); // food 6,000 → 5,000
    await fireEvent.press(screen.getByText('Biggest expense'));
    expect(navigate).toHaveBeenCalledWith('AddEditExpense', { expenseId: 'n2' });
  });

  it('offers a budget when none is set, and moves between months', async () => {
    const { navigate, setParams } = await show('2026-11');
    await fireEvent.press(screen.getByText('Set a budget'));
    expect(navigate).toHaveBeenCalledWith('Budget');
    await fireEvent.press(screen.getByLabelText('Previous month'));
    expect(setParams).toHaveBeenCalledWith({ month: '2026-10' });
  });

  it('says so for a month without entries', async () => {
    await show('2026-09');
    expect(screen.getByText('Nothing in September 2026')).toBeTruthy();
  });
});
