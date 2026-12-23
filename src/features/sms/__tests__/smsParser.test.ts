/**
 * The parser against REAL messages (lesson 40): the user's own SMS from
 * Kotak, Indian Bank and BOBCARD, with only the reference numbers as sent.
 * A new bank format starts here: paste it in as a test first.
 */
import { findDate, parseSms, splitMessages } from '../smsParser';

const KOTAK_CRED =
  'Sent Rs.40598.00 from Kotak Bank A/c X0023 to CRED Club on 01-12-26. UPI Ref 670114669300. Not done by you? Tap https://kotak.bank.in/KBANKT/Fraud';
const INDIAN_UPI =
  'Sent Rs.2000.00 from A/c *1823 on 14-12-26 to mpsd19-1@okaxis.RRN 634845821408.Avl Bal Rs.13842.14.Not you?SMS BLOCK to 9289592895-Indian Bank';
const INDIAN_CREDIT =
  'Your A/c *1823 is credited with Rs.78.00 on 14-12-26 by DIVYA N. RRN 634860643811. Available balance is Rs. 13920.14 - Indian Bank';
const INDIAN_PARKING =
  'Sent Rs.15.00 from A/c *1823 on 15-12-26 to Urapakkam Bike Parking.RRN 634914656815.Avl Bal Rs.13905.14.Not you?SMS BLOCK to 9289592895-Indian Bank';
const INDIAN_JIO =
  'Sent Rs.239.00 from A/c *1823 on 20-12-26 to Jio.RRN 672025613061.Avl Bal Rs.9490.14.Not you?SMS BLOCK to 9289592895-Indian Bank';
const BOB_FUEL =
  "Tank's full! Rs. 432.76 spent at Balasubramanian Auto D, Kanchi on your BOBCARD One Credit Card xxXX9909. Reward points added. To dispute, click: https://1crd.in/OneCrd/HQL";
const BOB_STATEMENT =
  'Your BOBCARD One Credit Card statement has been generated.Clear your dues before 2027-01-04 and ensure timely repayments.Check Bill: 1crd.in/OneCrd/StmtDshPay Now: 1crd.in/OneCrd/CnfmAmt**Please ignore if already paid- BOBCARD One Credit Card';

describe('parseSms, the real messages', () => {
  it('reads a CRED payment from Kotak as a card bill, not spending', () => {
    expect(parseSms(KOTAK_CRED)).toEqual({
      ok: true,
      sms: expect.objectContaining({
        type: 'cardBill',
        amount: 40598,
        date: '2026-12-01',
        digits: '0023',
        merchant: 'CRED Club',
        ref: '670114669300',
      }),
    });
  });

  it('keeps a bare UPI id as the payee, with the balance after', () => {
    expect(parseSms(INDIAN_UPI)).toEqual({
      ok: true,
      sms: expect.objectContaining({
        type: 'expense',
        amount: 2000,
        date: '2026-12-14',
        digits: '1823',
        merchant: null,
        upiId: 'mpsd19-1@okaxis',
        ref: '634845821408',
        balance: 13842.14,
      }),
    });
  });

  it('reads money in, and who sent it', () => {
    expect(parseSms(INDIAN_CREDIT)).toEqual({
      ok: true,
      sms: expect.objectContaining({
        type: 'income',
        amount: 78,
        date: '2026-12-14',
        digits: '1823',
        merchant: 'DIVYA N',
        ref: '634860643811',
        balance: 13920.14,
      }),
    });
  });

  it('reads plain UPI spends to a merchant', () => {
    expect(parseSms(INDIAN_PARKING)).toEqual({
      ok: true,
      sms: expect.objectContaining({ type: 'expense', amount: 15, merchant: 'Urapakkam Bike Parking' }),
    });
    expect(parseSms(INDIAN_JIO)).toEqual({
      ok: true,
      sms: expect.objectContaining({ type: 'expense', amount: 239, date: '2026-12-20', merchant: 'Jio' }),
    });
  });

  it("reads a card spend with the card's digits and the bank's fuel hint", () => {
    expect(parseSms(BOB_FUEL)).toEqual({
      ok: true,
      sms: expect.objectContaining({
        type: 'expense',
        amount: 432.76,
        digits: '9909',
        isCard: true,
        merchant: 'Balasubramanian Auto D, Kanchi',
        categoryHint: 'petrol',
        date: null, // this bank prints no date; the form uses the day it arrived
      }),
    });
  });

  it('skips a statement, even though it mentions money and a card', () => {
    expect(parseSms(BOB_STATEMENT)).toEqual({ ok: false, reason: 'statement' });
  });
});

describe('parseSms, what must never become an entry', () => {
  it('skips OTPs, failed payments and messages with no money verb', () => {
    expect(parseSms('123456 is your OTP for a txn of Rs.500 at Amazon. Do not share.')).toEqual({
      ok: false,
      reason: 'otp',
    });
    expect(parseSms('Your payment of Rs.300 to Swiggy has failed. Money will be refunded.')).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(parseSms('Get 10% cashback up to Rs.150 on your next order!')).toEqual({
      ok: false,
      reason: 'notTransaction',
    });
  });

  it('tells a card bill arriving, an ATM withdrawal and a refund apart', () => {
    const arrived = parseSms('Payment of Rs.40598.00 has been received towards your BOBCARD Credit Card xx9909.');
    expect(arrived.ok && arrived.sms.type).toBe('cardPayment');
    const atm = parseSms('Rs.5000.00 withdrawn from A/c *1823 at ATM KANCHIPURAM on 18-12-26.');
    expect(atm.ok && atm.sms.type).toBe('atm');
    const refund = parseSms('Refund of Rs.299.00 credited to your A/c *1823 from Amazon on 19-12-26.');
    expect(refund.ok && refund.sms.type).toBe('refund');
  });
});

describe('helpers', () => {
  it('reads the date formats banks use', () => {
    expect(findDate('on 14-12-26')).toBe('2026-12-14');
    expect(findDate('on 14/12/2026')).toBe('2026-12-14');
    expect(findDate('before 2027-01-04')).toBe('2027-01-04');
    expect(findDate('on 22-Dec-26')).toBe('2026-12-22');
    expect(findDate('no date here')).toBeNull();
  });

  it('splits several pasted messages on blank lines', () => {
    expect(splitMessages(`${INDIAN_JIO}\n\n${INDIAN_PARKING}\n`)).toHaveLength(2);
    expect(splitMessages(INDIAN_JIO)).toHaveLength(1);
  });
});
