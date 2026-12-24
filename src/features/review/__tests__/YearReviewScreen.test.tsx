/**
 * The year in review on screen (lesson 53): a real store with entries in two
 * years, the real selectors and yearReview.ts. Only "today" is pinned.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { YearReviewScreen } from '../screens/YearReviewScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2027-01-05' }));

type Props = NativeStackScreenProps<RootStackParamList, 'YearReview'>;

async function show(year?: string) {
  const navigate = jest.fn();
  const setParams = jest.fn();
  const navigation = { navigate, setParams } as unknown as Props['navigation'];
  const store = seedStore({
    accounts: [account('bank', 'bank', 0, 'Bank')],
    transactions: [
      transaction({ id: 'old', amount: 100000, category: 'food', date: '2025-06-10', accountId: 'bank' }),
      transaction({
        id: 'sal',
        kind: 'income',
        amount: 500000,
        category: 'salary',
        date: '2026-01-01',
        accountId: 'bank',
      }),
      transaction({ id: 'jan', amount: 60000, category: 'food', date: '2026-01-20', accountId: 'bank' }),
      transaction({
        id: 'tv',
        title: 'TV',
        amount: 60000,
        category: 'shopping',
        date: '2026-07-15',
        accountId: 'bank',
      }),
    ],
  });
  await renderWithProviders(
    <YearReviewScreen
      navigation={navigation}
      route={{ key: 'k', name: 'YearReview', params: year ? { year } : undefined } as Props['route']}
    />,
    store,
  );
  return { navigate, setParams };
}

describe('YearReviewScreen', () => {
  it('opens on last year and compares it with the one before', async () => {
    await show();
    expect(screen.getByText('2026')).toBeTruthy();
    expect(screen.getAllByText('₹1,20,000.00').length).toBeGreaterThan(0);
    expect(screen.getByText('₹20,000.00 more than 2025 (+20%)')).toBeTruthy();
    expect(screen.getByText('You kept 76% of your income')).toBeTruthy();
  });

  it('names the costliest month and the biggest expense, and moves between years', async () => {
    const { setParams } = await show('2026');
    expect(screen.getByText('Costliest month')).toBeTruthy();
    expect(screen.getByText(/TV · /)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Previous year'));
    expect(setParams).toHaveBeenCalledWith({ year: '2025' });
  });

  it('says so for a year without entries', async () => {
    await show('2024');
    expect(screen.getByText('Nothing in 2024')).toBeTruthy();
  });
});
