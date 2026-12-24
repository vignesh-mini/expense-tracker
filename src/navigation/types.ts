/**
 * Navigation types: the "contract" of which screens exist and what params
 * each one accepts. React Navigation reads these generics to type-check
 * navigate() calls and route.params.
 */
import type { SmsDraft } from '@/features/sms/smsDraft';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { AccountType } from '@/features/accounts/types';
import type { TransactionKind } from '@/features/expenses/types';
import type { RecurringPrefill } from '@/features/recurring/types';

export type AppTabsParamList = {
  /** Lesson 16: the overview, first tab. */
  Home: undefined;
  Expenses: undefined;
  Dashboard: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  // Auth group (rendered only while signed out)
  Login: undefined;
  SignUp: undefined;
  // App group (rendered only while signed in)
  Tabs: NavigatorScreenParams<AppTabsParamList> | undefined;
  /**
   * No id = create a new transaction (of `kind`, default expense); id = edit
   * that transaction. `loanId` pre-fills a payment towards that loan (lesson 19);
   * `ruleId` pre-fills the entry of a remind-only rule (lesson 21).
   */
  AddEditExpense:
    | {
        expenseId?: string;
        kind?: TransactionKind;
        loanId?: string;
        ruleId?: string;
        /** a new savings entry counted towards this goal (lesson 29) */
        goalId?: string;
        /** pay this credit card's bill: a transfer from a bank account INTO the card, amount = dues */
        payCardId?: string;
        /** lesson 41: pay this much (the statement still due) instead of everything owed */
        payAmount?: number;
        /** lesson 38: open with the split editor already showing ("Split a bill") */
        split?: boolean;
        /** lesson 40: an entry read from a bank SMS, for the user to check and save */
        sms?: SmsDraft;
        /** lesson 40, phase B: the phone's queue id of that SMS, cleared once the entry is saved */
        smsId?: string;
        /** lesson 49: a new entry that starts with this tag ("Add entry" on a tag's screen) */
        tag?: string;
        /** lesson 51: a typed quick-add line opened in the full form (same shape as an SMS draft) */
        quick?: SmsDraft;
        /** lesson 54: a new investment entry tagged with this holding ("Add money") */
        holdingId?: string;
      }
    | undefined;
  /** Several expenses for ONE day in a single save: shared date and account, one line each. */
  AddMultipleExpenses: undefined;
  /** Monthly caps per category (lesson 10). */
  Budget: undefined;
  /** Lesson 13: add categories, remove the ones you never use, restore them. */
  Categories: undefined;
  /** Paste a month of notes and add them in one go (lesson 14). */
  ImportExpenses: undefined;
  /**
   * Every expense of ONE category in ONE period, opened from the dashboard's
   * "By category" rows. `period` is "2025-12" (a month) or "2025" (a year):
   * dates are ISO strings, so one startsWith() filter serves both.
   */
  CategoryExpenses: { category: string; period: string };
  /** Lesson 15: where the money is. */
  Accounts: undefined;
  /** `type` preselects the type tile: the picker's "Add card" chip opens the form on Credit card. */
  AddEditAccount: { accountId?: string; type?: AccountType } | undefined;
  /** "What does your bank app say now?" for every account; works out the opening balances. */
  SetBalances: undefined;
  /** Lesson 16: the tray behind the bell on Home. */
  Notifications: undefined;
  /** Lesson 18: rules that add transactions and remind you. `loanId` pre-fills an EMI rule. */
  Recurring: undefined;
  AddEditRecurring: { ruleId?: string; loanId?: string; prefill?: RecurringPrefill } | undefined;
  /** Lesson 19: what I owe and what is owed to me. */
  Loans: undefined;
  LoanDetail: { loanId: string };
  /** Lesson 41: one credit card's bill, cycle and limit. */
  CardDetail: { accountId: string };
  /** Lesson 42: one month next to the month before; no month = last month. */
  MonthReview: { month?: string } | undefined;
  /** Lesson 45: net worth at every month end. */
  NetWorth: undefined;
  /** Lesson 46: every due date of one month; no month = this month. */
  BillCalendar: { month?: string } | undefined;
  /** Lesson 48: 80C / 80D / NPS by financial year. */
  Tax: undefined;
  /** Lesson 49: every tag with its total; one tag in full by its key. */
  Tags: undefined;
  TagDetail: { tagKey: string };
  /** Lesson 50: how many months of living your reachable money covers. */
  EmergencyFund: undefined;
  /** Lesson 52: mileage and cost per km from petrol entries with odometer readings. */
  Fuel: undefined;
  /** Lesson 53: a whole calendar year against the one before; no year = last year. */
  YearReview: { year?: string } | undefined;
  /** Lesson 54: holdings with their value and gain; one holding to add or edit. */
  Investments: undefined;
  AddEditHolding: { holdingId?: string } | undefined;
  AddEditLoan: { loanId?: string } | undefined;
  /** Lesson 20: wipe parts of the ledger on purpose. */
  DataTools: undefined;
  /** Lesson 25: who shares this ledger, and which ledger to show. */
  Household: undefined;
  Profile: undefined;
  /** Lesson 31: erase the account and everything it owns (Play's User Data policy). */
  DeleteAccount: undefined;
  /** Lesson 24: back up to a JSON file, restore from one. */
  Backup: undefined;
  /** Lesson 22: month-by-month cash flow, category trends, CSV export. */
  Reports: undefined;
  /** Lesson 21: savings goals. */
  Goals: undefined;
  /** Lesson 38: who owes you for split bills; one person's history; recording a pay-back. */
  Splits: undefined;
  SplitPerson: { personKey: string };
  /** `prefill`: lesson 40, a pay-back read from a bank SMS */
  SettleUp: {
    personKey: string;
    prefill?: { amount: number; accountId: string | null; date: string; smsRef: string | null; smsId?: string | null };
  };
  /** Lesson 40: paste bank SMS, get entries ready to check and save. */
  SmsImport: undefined;
  AddEditGoal: { goalId?: string } | undefined;
};

// Makes the plain `useNavigation()` hook aware of our routes everywhere,
// without passing a generic each time.
declare global {
  namespace ReactNavigation {
    // An empty interface is the documented way to merge our routes into the library's type.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
