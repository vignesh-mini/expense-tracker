import type { PersonBalance } from '@/features/splits/split';
import { account, transaction } from '@/test-utils/render';
import { checkBalance, draftFromSms, findDuplicate, matchAccount, matchPerson, pairCardSms } from '../smsDraft';
import { parseSms, type ParsedSms } from '../smsParser';

const accounts = [
  { ...account('indian', 'bank', 0, 'INDIAN'), lastDigits: '1823' },
  { ...account('kotak', 'bank', 0, 'KOTAK'), lastDigits: '0023' },
  { ...account('bob', 'card', 0, 'BOBCARD'), lastDigits: '9909' },
  account('cash', 'cash', 0, 'Cash'),
];
const RECEIVED = '2026-12-23';

function parsed(text: string): ParsedSms {
  const result = parseSms(text);
  if (!result.ok) throw new Error(`not parsed: ${result.reason}`);
  return result.sms;
}
const draft = (text: string, transactions = [] as ReturnType<typeof transaction>[]) =>
  draftFromSms(parsed(text), { accounts, transactions, received: RECEIVED });

describe('matchAccount', () => {
  it('finds the one account with those last digits, and prefers the kind the SMS names', () => {
    expect(matchAccount(accounts, '1823', false)?.id).toBe('indian');
    expect(matchAccount(accounts, '9909', true)?.id).toBe('bob');
    expect(matchAccount(accounts, '4444', false)).toBeNull();
    const twin = [...accounts, { ...account('sbi', 'bank', 0, 'SBI'), lastDigits: '1823' }];
    expect(matchAccount(twin, '1823', false)).toBeNull(); // two banks: ask, do not guess
  });
});

describe('draftFromSms', () => {
  it('turns a Kotak CRED payment into a transfer to the only card', () => {
    expect(draft('Sent Rs.40598.00 from Kotak Bank A/c X0023 to CRED Club on 01-12-26. UPI Ref 670114669300.')).toEqual(
      {
        kind: 'transfer',
        title: 'CRED Club',
        amount: 40598,
        category: 'transfer',
        accountId: 'kotak',
        toAccountId: 'bob',
        date: '2026-12-01',
        note: 'Ref 670114669300',
        smsRef: '670114669300',
        smsPayee: 'CRED Club',
      },
    );
  });

  it("files a card spend on the card with the bank's fuel hint, dated the day it arrived", () => {
    expect(
      draft(
        "Tank's full! Rs. 432.76 spent at Balasubramanian Auto D, Kanchi on your BOBCARD One Credit Card xxXX9909.",
      ),
    ).toMatchObject({
      kind: 'expense',
      category: 'petrol',
      accountId: 'bob',
      date: RECEIVED,
      title: 'Balasubramanian Auto D, Kanchi',
    });
  });

  it('uses the category you chose last time for the same payee', () => {
    const history = [transaction({ id: 'old', title: 'jio', category: 'bills' })];
    expect(draft('Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.', history)).toMatchObject({
      category: 'bills',
      accountId: 'indian',
    });
  });

  it('leaves the title empty for a bare UPI id and keeps the id in the note', () => {
    expect(draft('Sent Rs.2000.00 from A/c *1823 on 14-12-26 to mpsd19-1@okaxis.RRN 634845821408.')).toMatchObject({
      title: '',
      note: 'UPI mpsd19-1@okaxis · Ref 634845821408',
    });
  });

  it('makes an ATM withdrawal a transfer into Cash, and money in an income', () => {
    expect(draft('Rs.5000.00 withdrawn from A/c *1823 at ATM KANCHIPURAM on 18-12-26.')).toMatchObject({
      kind: 'transfer',
      accountId: 'indian',
      toAccountId: 'cash',
    });
    expect(draft('Your A/c *1823 is credited with Rs.78.00 on 14-12-26 by DIVYA N. RRN 634860643811.')).toMatchObject({
      kind: 'income',
      category: 'other_income',
      title: 'DIVYA N',
    });
  });

  it('never dates an entry in the future', () => {
    expect(draft('Sent Rs.15.00 from A/c *1823 on 30-12-26 to Parking.RRN 634914656815.').date).toBe(RECEIVED);
  });
});

describe('findDuplicate', () => {
  const jio = draft('Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.');

  it('is certain with the same bank reference, and only suspicious with the same amount and day', () => {
    expect(findDuplicate(jio, [transaction({ id: 'a', smsRef: '672025613061' })])).toEqual({ kind: 'same', id: 'a' });
    const lookalike = transaction({ id: 'b', amount: 239, date: '2026-12-20', accountId: 'indian' });
    expect(findDuplicate(jio, [lookalike])).toEqual({ kind: 'maybe', id: 'b' });
    expect(findDuplicate(jio, [transaction({ id: 'c', amount: 239, date: '2026-12-19' })])).toEqual({ kind: 'none' });
  });
});

describe('matchPerson', () => {
  const divya = { key: 'divya', name: 'Divya', balance: 300 } as PersonBalance;
  it('matches a split friend by first name, only while they owe you', () => {
    expect(matchPerson([divya], 'DIVYA N')).toBe(divya);
    expect(matchPerson([{ ...divya, balance: 0 }], 'DIVYA N')).toBeNull();
    expect(matchPerson([divya], 'Jio')).toBeNull();
  });
});

describe('phase C: learning from what you saved', () => {
  const JIO_SMS = 'Sent Rs.239.00 from A/c *1823 on 20-12-26 to JIO MOBILITY.RRN 672025613061.';

  it('takes the name and category you gave the same SMS payee last time', () => {
    const renamed = transaction({ id: 'old', title: 'Jio recharge', category: 'bills', smsPayee: 'Jio Mobility' });
    expect(draft(JIO_SMS, [renamed])).toMatchObject({
      title: 'Jio recharge',
      category: 'bills',
      smsPayee: 'JIO MOBILITY',
    });
  });

  it('still learns the category from an entry titled like the payee', () => {
    const typed = transaction({ id: 'typed', title: 'jio mobility', category: 'bills' });
    expect(draft(JIO_SMS, [typed])).toMatchObject({ title: 'JIO MOBILITY', category: 'bills' });
  });
});

describe('phase C: the two SMS of one card bill', () => {
  const BILL = 'Sent Rs.40598.00 from Kotak Bank A/c X0023 to CRED Club on 01-12-26. UPI Ref 670114669300.';
  const ARRIVED = 'Payment of Rs.40598.00 has been received towards your BOBCARD Credit Card xx9909.';

  it('finds the transfer already saved from the bank side when the card side arrives days later', () => {
    const saved = transaction({
      id: 'cred',
      kind: 'transfer',
      amount: 40598,
      date: '2026-12-01',
      accountId: 'kotak',
      toAccountId: 'bob',
      category: 'transfer',
    });
    const cardSide = { ...draft(ARRIVED), date: '2026-12-03' };
    expect(findDuplicate(cardSide, [saved])).toEqual({ kind: 'maybe', id: 'cred' });
    expect(findDuplicate({ ...cardSide, date: '2026-12-06' }, [saved])).toEqual({ kind: 'none' });
  });

  it('pairs a card bill with the closest card payment of the same amount', () => {
    const bill = { type: 'cardBill', draft: draft(BILL) };
    const payment = { type: 'cardPayment', draft: { ...draft(ARRIVED), date: '2026-12-02' } };
    const other = { type: 'cardPayment', draft: { ...draft(ARRIVED), amount: 500, date: '2026-12-02' } };
    expect([...pairCardSms([bill, null, other, payment])]).toEqual([[3, 0]]);
    expect([...pairCardSms([bill, { ...payment, draft: { ...payment.draft, date: '2026-12-09' } }])]).toEqual([]);
  });
});

describe('phase C: the bank balance in the SMS', () => {
  const PARKING =
    'Sent Rs.15.00 from A/c *1823 on 15-12-26 to Urapakkam Bike Parking.RRN 634914656815.Avl Bal Rs.13905.14.';
  const withOpening = (opening: number) =>
    accounts.map((item) => (item.id === 'indian' ? { ...item, openingBalance: opening } : item));

  it('is quiet when the app agrees, counting this entry if it is not saved yet', () => {
    const d = draft(PARKING);
    expect(checkBalance(13905.14, d, withOpening(13920.14), [], false)).toBeNull();
    const saved = transaction({ id: 'p', amount: 15, date: '2026-12-15', accountId: 'indian' });
    expect(checkBalance(13905.14, d, withOpening(13920.14), [saved], true)).toBeNull();
  });

  it('reports the difference, looking only up to the SMS day', () => {
    const later = transaction({ id: 'later', amount: 5000, date: '2026-12-20', accountId: 'indian' });
    expect(checkBalance(13905.14, draft(PARKING), withOpening(10000), [later], false)).toEqual({
      accountId: 'indian',
      bank: 13905.14,
      app: 9985,
      delta: 3920.14,
    });
  });

  it('skips cards and SMS without a balance', () => {
    const card = draft("Tank's full! Rs. 432.76 spent at Bala Auto on your BOBCARD One Credit Card xxXX9909.");
    expect(checkBalance(1000, card, accounts, [], false)).toBeNull();
    expect(checkBalance(null, draft(PARKING), accounts, [], false)).toBeNull();
  });
});
