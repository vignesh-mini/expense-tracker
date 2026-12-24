import { account, transaction } from '@/test-utils/render';
import { buildSmsRows, planInbox, type SmsRowsContext } from '../smsRows';

const BOB_FUEL =
  "Tank's full! Rs. 432.76 spent at Balasubramanian Auto D, Kanchi on your BOBCARD One Credit Card xxXX9909.";
const JIO = 'Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.';
const STATEMENT = 'Your BOBCARD One Credit Card statement has been generated.Clear your dues before 2027-01-04.';

const context: SmsRowsContext = {
  accounts: [{ ...account('bob', 'card', 0, 'BOBCARD'), lastDigits: '9909' }],
  transactions: [],
  people: [],
  customHints: [],
};

describe('buildSmsRows', () => {
  it('dates an SMS without a date by the day the phone received it', () => {
    const received = new Date(2026, 11, 21, 18, 30).getTime(); // 21 Dec, local time
    const [row] = buildSmsRows([{ id: 'q1', body: BOB_FUEL, receivedAt: received }], context, '2026-12-23');
    expect(row).toMatchObject({ kind: 'entry', id: 'q1', draft: { date: '2026-12-21', accountId: 'bob' } });
  });

  it('keeps the queue id on skipped rows too, so they can be ignored', () => {
    expect(buildSmsRows([{ id: 'q2', body: STATEMENT, receivedAt: null }], context, '2026-12-23')).toEqual([
      { kind: 'skip', id: 'q2', message: STATEMENT, reason: 'statement' },
    ]);
  });
});

describe('planInbox', () => {
  it('drops what is not a payment and what is already in the ledger, keeps the rest', () => {
    const items = [
      { id: 'a', body: JIO },
      { id: 'b', body: STATEMENT },
      { id: 'c', body: BOB_FUEL },
    ];
    const entered = [transaction({ id: 'saved', smsRef: '672025613061' })];
    const { keep, drop } = planInbox(items, entered);
    expect(keep.map((item) => item.id)).toEqual(['c']);
    expect(drop.map((item) => item.id)).toEqual(['a', 'b']);
  });
});
