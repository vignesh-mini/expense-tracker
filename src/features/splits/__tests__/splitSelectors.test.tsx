/**
 * Split bills through the REAL store (lesson 38): one dinner and one pay-back,
 * then every number the app shows about them must agree. The pure helpers are
 * tested in split.test.ts; this checks that the selectors use them, so no
 * screen counts a friend's share as your spending or a pay-back as income.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { selectAccountBalances } from '@/features/accounts/selectors';
import { selectMonthIncome, selectMonthSections, selectMonthTotal } from '@/features/expenses/selectors';
import { SETTLEMENT_CATEGORY } from '@/features/expenses/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { formatCurrency } from '@/utils/format';
import { SplitEditor } from '../components/SplitEditor';
import { selectPersonBalances, selectSplitPeopleNames, selectTotalOwedToYou } from '../selectors';
import type { ShareDraft } from '../split';

const dinner = transaction({
  id: 'dinner',
  amount: 1200,
  date: '2026-12-20',
  accountId: 'bank',
  split: [
    { name: 'Arun', amount: 300 },
    { name: 'Priya', amount: 300 },
    { name: 'Karthik', amount: 300 },
  ],
});
const arunPaid = transaction({
  id: 'arun-paid',
  kind: 'income',
  amount: 300,
  category: SETTLEMENT_CATEGORY,
  date: '2026-12-21',
  accountId: 'bank',
  settledWith: 'Arun',
});

describe('split bills in the store', () => {
  const store = seedStore({ accounts: [account('bank', 'bank', 5000)], transactions: [dinner, arunPaid] });
  const state = store.getState();

  it('counts only your share as spending, and the pay-back not as income', () => {
    expect(selectMonthTotal(state, '2026-12')).toBe(300);
    expect(selectMonthIncome(state, '2026-12')).toBe(0);
  });

  it('moves the account by the real money: the whole bill out, the pay-back in', () => {
    expect(selectAccountBalances(state)[0].balance).toBe(5000 - 1200 + 300);
  });

  it('totals each day the list shows with the same rule', () => {
    const days = selectMonthSections(state, '2026-12');
    expect(days.find((day) => day.date === '2026-12-20')).toMatchObject({ total: 300, income: 0 });
    expect(days.find((day) => day.date === '2026-12-21')).toMatchObject({ total: 0, income: 0 });
  });

  it('works out who owes what', () => {
    expect(selectPersonBalances(state).map((person) => [person.name, person.balance])).toEqual([
      ['Karthik', 300],
      ['Priya', 300],
      ['Arun', 0],
    ]);
    expect(selectTotalOwedToYou(state)).toBe(600);
  });
});

/** The editor is controlled; this holder plays the form's part. */
function Holder({ total, start }: { total: number; start: ShareDraft[] }) {
  const [drafts, setDrafts] = useState(start);
  const [custom, setCustom] = useState(false);
  return (
    <SplitEditor
      total={total}
      drafts={drafts}
      custom={custom}
      onChange={(next, nextCustom) => {
        setDrafts(next);
        setCustom(nextCustom);
      }}
    />
  );
}

describe('SplitEditor', () => {
  it('splits evenly until an amount is typed, and keeps your share in view', async () => {
    await renderWithProviders(
      <Holder
        total={1200}
        start={[
          { name: 'Arun', amount: '' },
          { name: 'Priya', amount: '' },
        ]}
      />,
    );
    expect(screen.getByText(`Your share ${formatCurrency(400)}`)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Arun's share"), '500');
    // Priya keeps the 400 she showed; you are left with 300.
    expect(screen.getByText(`Your share ${formatCurrency(300)}`)).toBeTruthy();
    await fireEvent.press(screen.getByText('Split equally'));
    expect(screen.getByText(`Your share ${formatCurrency(400)}`)).toBeTruthy();
  });

  it('offers people you split with before as one-tap chips', async () => {
    const store = seedStore({ transactions: [dinner] });
    expect(selectSplitPeopleNames(store.getState())).toEqual(['Arun', 'Karthik', 'Priya']);
    await renderWithProviders(<Holder total={900} start={[{ name: 'Arun', amount: '' }]} />, store);
    expect(screen.queryByLabelText('Add person: Arun')).toBeNull(); // already in the bill
    await fireEvent.press(screen.getByLabelText('Add person: Priya'));
    expect(screen.getByDisplayValue('Priya')).toBeTruthy();
    expect(screen.getByText(`Your share ${formatCurrency(300)}`)).toBeTruthy();
  });
});
