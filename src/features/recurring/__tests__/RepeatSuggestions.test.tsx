/**
 * "Looks like it repeats" end to end (lesson 43): a real store with three
 * months of Netflix typed by hand, the real selector and detector. A tap opens
 * the rule form filled in; the cross hides it and remembers that.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { RepeatSuggestions } from '../components/RepeatSuggestions';
import { recurringLive } from '../recurringSlice';
import { dismissedRepeatsLoaded } from '../repeatsSlice';
import { ruleFromPrefill } from '../types';

const mockNavigate = jest.fn();
jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: mockNavigate }),
}));

async function show(loaded = true) {
  const store = seedStore({
    transactions: ['2026-10-10', '2026-11-10', '2026-12-10'].map((date, i) =>
      transaction({ id: `n${i}`, title: 'Netflix', amount: 649, category: 'entertainment', date, accountId: 'card' }),
    ),
  });
  store.dispatch(recurringLive.received([]));
  if (loaded) store.dispatch(dismissedRepeatsLoaded({ uid: 'u1', keys: [] }));
  await renderWithProviders(<RepeatSuggestions />, store);
  return store;
}

beforeEach(() => mockNavigate.mockClear());

describe('RepeatSuggestions', () => {
  it('offers a payment typed every month and opens the rule form filled in', async () => {
    await show();
    expect(screen.getByText('Looks like it repeats')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Make Netflix a rule'));
    expect(mockNavigate).toHaveBeenCalledWith('AddEditRecurring', {
      prefill: {
        kind: 'expense',
        title: 'Netflix',
        amount: 649,
        category: 'entertainment',
        accountId: 'card',
        frequency: 'monthly',
        startDate: '2027-01-10',
      },
    });
  });

  it('hides one for good with the cross', async () => {
    const store = await show();
    await fireEvent.press(screen.getByLabelText('Netflix is not a repeat, hide it'));
    expect(screen.queryByText('Looks like it repeats')).toBeNull();
    expect(store.getState().repeats.dismissed).toEqual(['netflix|monthly']);
  });

  it('waits for the "not a repeat" list before offering anything', async () => {
    await show(false);
    expect(screen.queryByText('Looks like it repeats')).toBeNull();
  });

  it('seeds the rule with the detected schedule', () => {
    expect(
      ruleFromPrefill({ title: 'Netflix', frequency: 'yearly', startDate: '2027-01-10' }, '2026-12-24'),
    ).toMatchObject({ frequency: 'yearly', startDate: '2027-01-10' });
  });
});
