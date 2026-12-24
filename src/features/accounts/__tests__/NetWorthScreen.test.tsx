/**
 * Net worth history on screen (lesson 45): a real store with three months of
 * entries, the real selectors. Only "today" is pinned. The last point must be
 * exactly Home's net worth.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { selectNetWorthHistory, selectTotalNetWorth } from '@/features/loans/selectors';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { NetWorthScreen } from '../screens/NetWorthScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));

type Props = NativeStackScreenProps<RootStackParamList, 'NetWorth'>;

function makeStore() {
  return seedStore({
    accounts: [account('bank', 'bank', 10000, 'Bank'), account('card', 'card', 0, 'Card')],
    transactions: [
      transaction({
        id: 'sal',
        kind: 'income',
        amount: 50000,
        category: 'salary',
        date: '2026-10-01',
        accountId: 'bank',
      }),
      transaction({ id: 'rent', amount: 20000, date: '2026-10-05', accountId: 'bank' }),
      transaction({ id: 'tv', amount: 15000, date: '2026-11-20', accountId: 'card' }),
      transaction({ id: 'dec', amount: 5000, date: '2026-12-03', accountId: 'bank' }),
    ],
  });
}

async function show() {
  const navigation = {} as Props['navigation'];
  await renderWithProviders(
    <NetWorthScreen navigation={navigation} route={{ key: 'k', name: 'NetWorth' } as Props['route']} />,
    makeStore(),
  );
}

describe('NetWorthScreen', () => {
  it('ends on the same number as Home', () => {
    const store = makeStore();
    const history = selectNetWorthHistory(store.getState(), '2026-12-24', 12);
    expect(history.at(-1)?.netWorth).toBe(selectTotalNetWorth(store.getState(), '2026-12-24'));
  });

  it('shows today, the change since the first month, and every month end', async () => {
    await show();
    // 40,000 at the end of October; 20,000 now.
    expect(screen.getByText('Net worth now')).toBeTruthy();
    expect(screen.getByText('−₹20,000.00 in 2 months')).toBeTruthy();
    expect(screen.getByText('October 2026')).toBeTruthy();
    expect(screen.getByText('₹40,000.00')).toBeTruthy();
    expect(screen.getByText('−₹15,000.00')).toBeTruthy(); // November's change: the TV on the card
  });

  it('switches to all months', async () => {
    await show();
    await fireEvent.press(screen.getByText('All'));
    expect(screen.getByText('December 2026')).toBeTruthy();
  });
});
