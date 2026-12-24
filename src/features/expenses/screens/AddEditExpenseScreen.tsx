import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '@/components/TextInput';
import { Text } from '@/components/Text';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { Button } from '@/components/Button';
import { useDialog } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { useToast } from '@/components/toast';
import { selectAccounts } from '@/features/accounts/accountsSlice';
import { AccountPicker } from '@/features/accounts/components/AccountPicker';
import { isLiability, selectAccountBalances, type AccountBalance } from '@/features/accounts/selectors';
import { NewCategoryPanel } from '@/features/categories/components/NewCategoryPanel';
import { GoalPicker } from '@/features/goals/components/GoalPicker';
import { TaxSectionPicker } from '@/features/tax/components/TaxSectionPicker';
import { TagEditor } from '@/features/tags/components/TagEditor';
import { FuelFields } from '@/features/fuel/components/FuelFields';
import { HoldingPicker } from '@/features/investments/components/HoldingPicker';
import { selectOpenHoldings } from '@/features/investments/selectors';
import { FUEL_CATEGORY } from '@/features/fuel/fuel';
import { suggestTaxSection, TAX_CATEGORIES, type TaxSection } from '@/features/tax/tax';
import {
  getCategoryMeta,
  selectIncomeOptions,
  selectCategoryMetaMap,
  selectCategoryOptions,
} from '@/features/categories/selectors';
import { selectLoanById } from '@/features/loans/selectors';
import type { Loan } from '@/features/loans/types';
import { selectRecurringById } from '@/features/recurring/selectors';
import type { RecurringRule } from '@/features/recurring/types';
import type { RootStackParamList } from '@/navigation/types';
import { SplitEditor } from '@/features/splits/components/SplitEditor';
import { smsDismissed } from '@/features/sms/smsInboxSlice';
import { dismissSms } from '@/services/smsReader';
import { resolveShares, shareProblem, type ShareDraft } from '@/features/splits/split';
import { useUnsavedDraft } from '@/navigation/useUnsavedGuard';
import { round2 } from '@/utils/money';
import { colors, radius, shadow, spacing, type, typography } from '@/theme';
import {
  currencySymbol,
  formatAmountDraft,
  formatCurrency,
  isValidISODate,
  sanitizeAmountInput,
  todayISO,
} from '@/utils/format';
import { categoryFill, TRANSFER_META } from '../categories';
import { CategoryChoices, CategoryPill } from '../components/CategoryDropdown';
import { DayChips } from '../components/DayChips';
import { QuickPickChips } from '../components/QuickPickChips';
import { addExpense, deleteExpense, selectExpensesMutating, updateExpense } from '../expensesSlice';
import { selectExpenseById, selectQuickPicks } from '../selectors';
import type { QuickPick } from '../quickPicks';
import {
  SET_ASIDE_CATEGORIES,
  TRANSFER_CATEGORY,
  type ExpenseCategory,
  type SplitShare,
  type Transaction,
  type TransactionInput,
  type TransactionKind,
} from '../types';
import { useT, type Strings } from '@/i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;

type FieldErrors = Partial<Record<'title' | 'amount' | 'date' | 'account' | 'toAccount' | 'split', string>>;

/** Icons per kind; the labels come from the dictionary (lesson 35). */
const KIND_ICONS = {
  expense: 'wallet-outline',
  income: 'trending-up-outline',
  transfer: 'swap-horizontal-outline',
} as const;

/** The kind switch, worded in the current language. */
function kindOptions(t: Strings) {
  return (['expense', 'income', 'transfer'] as const).map((key) => ({
    key,
    label: t.kinds[key],
    icon: KIND_ICONS[key],
  }));
}

/** Starting values for a loan payment (lesson 19): the EMI, into the loan's account, filed as debt. */
function paymentSeed(loan: Loan) {
  const owed = loan.direction === 'owed';
  return {
    kind: owed ? 'expense' : 'income',
    title: `${owed ? 'EMI' : 'Repayment'}: ${loan.title}`,
    amount: loan.emi ?? 0,
    category: owed ? 'loan' : 'loan_repaid',
    accountId: loan.accountId,
    toAccountId: null,
    date: todayISO(),
    note: '',
    goalId: null,
  } as const satisfies Partial<Transaction>;
}

/**
 * Starting values for paying a credit card's bill: a TRANSFER from the first
 * money-holding account INTO the card, for what is owed. A transfer, not an
 * expense, because the spending was already counted when each purchase went
 * on the card (lesson 15); the bill only moves money to clear the debt.
 */
function cardBillSeed(card: AccountBalance, fromAccountId: string | null, payAmount?: number) {
  return {
    kind: 'transfer',
    title: `${card.account.name} bill`,
    // Lesson 41: the card screen passes the statement still due; Accounts' Pay chip, everything owed.
    amount: payAmount && payAmount > 0 ? round2(payAmount) : Math.max(0, round2(-card.balance)),
    category: TRANSFER_CATEGORY,
    accountId: fromAccountId,
    toAccountId: card.account.id,
    date: todayISO(),
    note: '',
    goalId: null,
  } as const satisfies Partial<Transaction>;
}

/** Starting values for a remind-only rule's entry (lesson 21): the template, dated today. */
function ruleSeed(rule: RecurringRule) {
  return {
    kind: rule.kind,
    title: rule.title,
    amount: rule.amount,
    category: rule.category,
    accountId: rule.accountId,
    toAccountId: rule.toAccountId,
    date: todayISO(),
    note: rule.note,
    goalId: rule.goalId,
  } as const satisfies Partial<Transaction>;
}

/**
 * One screen for every kind of transaction (lesson 15). The kind switch at the
 * top changes which fields show: expenses pick a spending category, income
 * picks a source, a transfer picks two accounts. Everything else (amount,
 * date, note, save/delete) is shared, which is the point of one record type.
 *
 * If the route carries an `expenseId`, the form pre-fills from Redux and
 * saves with updateExpense; otherwise it starts empty and uses addExpense.
 * (The thunks kept their historical names; they handle any kind.)
 *
 * Form layout follows how people actually log money: the AMOUNT is the one
 * thing they always know, so it comes first and big, with the keyboard
 * already open. Everything else is a tap rather than typing.
 */
export function AddEditExpenseScreen({ route, navigation }: Props) {
  const expenseId = route.params?.expenseId;
  const existing = useAppSelector((state) => (expenseId ? selectExpenseById(state, expenseId) : undefined));
  const mutating = useAppSelector(selectExpensesMutating);
  // A payment towards a loan: opened from the loan screen, or an existing payment being edited.
  const loanId = expenseId ? (existing?.loanId ?? null) : (route.params?.loanId ?? null);
  const loan = useAppSelector((state) => (loanId ? selectLoanById(state, loanId) : undefined));
  // The entry of a remind-only rule (lesson 21): opened from Home's Upcoming card.
  const ruleId = expenseId ? null : (route.params?.ruleId ?? null);
  const rule = useAppSelector((state) => (ruleId ? selectRecurringById(state, ruleId) : undefined));
  // Paying a card bill: opened from the card's Pay button on Accounts.
  const payCardId = expenseId ? null : (route.params?.payCardId ?? null);
  const cardRow = useAppSelector((state) =>
    payCardId ? selectAccountBalances(state).find((row) => row.account.id === payCardId) : undefined,
  );
  const payFrom = useAppSelector((state) => selectAccounts(state).find((account) => !isLiability(account))?.id ?? null);
  // Lesson 40: an entry read from a bank SMS, already shaped by smsDraft.ts.
  // Lesson 51: a quick-add line opened with Edit arrives in the same shape (no bank reference).
  const smsDraft = expenseId ? undefined : (route.params?.sms ?? route.params?.quick);
  const seed =
    existing ??
    (smsDraft ? { ...smsDraft, goalId: null } : undefined) ??
    (loan
      ? paymentSeed(loan)
      : rule
        ? ruleSeed(rule)
        : cardRow
          ? cardBillSeed(cardRow, payFrom, route.params?.payAmount)
          : undefined);
  const categoryOptions = useAppSelector(selectCategoryOptions);
  const incomeOptions = useAppSelector(selectIncomeOptions);
  const metaMap = useAppSelector(selectCategoryMetaMap);
  const accounts = useAppSelector(selectAccounts);
  const dispatch = useAppDispatch();
  const dialog = useDialog();
  const toast = useToast();

  const presetGoalId = expenseId ? null : (route.params?.goalId ?? null);
  // Lesson 54: "Add money" on an investment opens an investment entry already tagged with it.
  const presetHoldingId = expenseId ? null : (route.params?.holdingId ?? null);
  const [kind, setKind] = useState<TransactionKind>(seed?.kind ?? route.params?.kind ?? 'expense');
  // Keep inputs as strings while typing; convert to numbers only on submit.
  const [title, setTitle] = useState(seed?.title ?? '');
  const [amount, setAmount] = useState(seed && seed.amount > 0 ? String(seed.amount) : '');
  // One category state per kind, so switching Expense -> Income -> Expense keeps the choice.
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>(
    // Opened from a goal's "Add money": a savings entry, already tagged (lesson 29).
    seed?.kind === 'expense' ? seed.category : presetGoalId ? 'savings' : presetHoldingId ? 'investment' : 'food',
  );
  const [incomeCategory, setIncomeCategory] = useState<ExpenseCategory>(
    seed?.kind === 'income' ? seed.category : 'salary',
  );
  // A new transaction defaults to the first account so most entries need no extra tap.
  const [accountId, setAccountId] = useState<string | null>(
    existing ? existing.accountId : (seed?.accountId ?? accounts[0]?.id ?? null),
  );
  const [toAccountId, setToAccountId] = useState<string | null>(seed?.toAccountId ?? null);
  const [date, setDate] = useState(seed && isValidISODate(seed.date) ? seed.date : todayISO());
  const [note, setNote] = useState(seed?.note ?? '');
  // Lesson 21: which goal this money is for; only meaningful for set-aside entries and transfers.
  const [goalId, setGoalId] = useState<string | null>(seed?.goalId ?? presetGoalId);
  // Lesson 38: the other people's parts of this bill, as typed. An existing split opens with its
  // saved amounts (custom); "Split a bill" from the Splits screen opens with one empty row.
  const [splitDrafts, setSplitDrafts] = useState<ShareDraft[]>(
    () =>
      existing?.split?.map((share) => ({ name: share.name, amount: String(share.amount) })) ??
      (!expenseId && route.params?.split ? [{ name: '', amount: '' }] : []),
  );
  const [splitCustom, setSplitCustom] = useState(Boolean(existing?.split?.length));
  // Lesson 48: the tax-saving section this entry counts towards, if any.
  const [taxSection, setTaxSection] = useState<TaxSection | null>(existing?.taxSection ?? null);
  // Lesson 49: what this was for; "Add entry" on a tag's screen opens with that tag.
  // Lesson 52: the fuel log's fields, kept as typed strings like the amount.
  const [odometer, setOdometer] = useState(existing?.odometer ? String(existing.odometer) : '');
  const [litres, setLitres] = useState(existing?.litres ? String(existing.litres) : '');
  const [vehicle, setVehicle] = useState(existing?.vehicle ?? '');
  const [holdingId, setHoldingId] = useState<string | null>(existing?.holdingId ?? presetHoldingId);
  const openHoldings = useAppSelector(selectOpenHoldings);
  const [tags, setTags] = useState<string[]>(
    existing?.tags ?? (!expenseId && route.params?.tag ? [route.params.tag] : []),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  // Lesson 39: entries you make often, for a NEW plain entry only (not an edit, a loan payment, a
  // rule's entry, a card bill or a goal's "Add money", which all come with their own values).
  const offerPicks = !expenseId && !seed && !presetGoalId && kind !== 'transfer';
  const picks = useAppSelector((state) =>
    selectQuickPicks(state, kind === 'income' ? 'income' : 'expense', todayISO()),
  );

  // Every string that differs between the three kinds, from the dictionary (lesson 35).
  const t = useT();
  const copy = {
    title: t.form.titles[kind],
    amountLabel: t.form.amount[kind],
    titlePlaceholder: t.form.titlePlaceholder[kind],
    accountLabel: t.form.account[kind],
    save: t.form.save[kind],
    saved: t.form.saved[kind],
    updated: t.form.updated[kind],
  };

  // The category control is a dropdown (pill + inline choices) to keep the form short.
  const [pickerOpen, setPickerOpen] = useState(false);
  const category = kind === 'income' ? incomeCategory : expenseCategory;
  const setCategory = kind === 'income' ? setIncomeCategory : setExpenseCategory;
  const pickerOptions = kind === 'income' ? incomeOptions : categoryOptions;
  const categoryMeta =
    pickerOptions.find((option) => option.id === category)?.meta ?? getCategoryMeta(metaMap, category);
  const isSetAside = (kind === 'expense' && SET_ASIDE_CATEGORIES.has(expenseCategory)) || kind === 'transfer';
  // Only spending can be split: not income, a transfer, money set aside, or a loan payment.
  const canSplit = kind === 'expense' && !isSetAside && !loan;
  const isFuelEntry = kind === 'expense' && expenseCategory === FUEL_CATEGORY;
  // Lesson 54: money INTO an investment (an investment or savings expense, never a transfer, so it
  // is counted once in net worth) or OUT of one (interest or other income: a redemption, a dividend).
  const offerHolding =
    (openHoldings.length > 0 || holdingId !== null) &&
    ((kind === 'expense' && SET_ASIDE_CATEGORIES.has(expenseCategory)) ||
      (kind === 'income' && (incomeCategory === 'interest' || incomeCategory === 'other_income')));
  // Lesson 48: offer the tax tag where it is likely (PPF, LIC, health insurance...), never on a tea.
  const offerTax =
    kind !== 'income' &&
    (kind === 'transfer' ||
      TAX_CATEGORIES.has(expenseCategory) ||
      suggestTaxSection(title) !== null ||
      taxSection !== null);

  // What the form opened with versus what it holds now: any difference makes it "dirty" and Back
  // asks first. The WHOLE draft is compared (release audit M13); the first version only watched the
  // typed fields, so a changed category, date, account or goal was lost by a stray Back.
  const releaseGuard = useUnsavedDraft(
    {
      kind,
      amount,
      title,
      note,
      category,
      date,
      accountId,
      toAccountId,
      goalId,
      taxSection,
      tags: JSON.stringify(tags),
      odometer,
      litres,
      vehicle,
      holdingId,
      splitCustom,
      // The guard compares plain values, so the share rows go in as one string.
      splitDrafts: JSON.stringify(splitDrafts),
    },
    kind,
  );

  // The header title follows the kind; useLayoutEffect sets it before paint.
  useLayoutEffect(() => {
    navigation.setOptions({ title: expenseId ? t.form.editTitles[kind] : copy.title });
  }, [navigation, expenseId, kind, copy.title, t]);

  /** Returns a clean TransactionInput, or null (and sets field errors) if invalid. */
  function validate(): TransactionInput | null {
    const next: FieldErrors = {};
    const parsedAmount = Number(amount);

    if (!amount.trim() || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      next.amount = t.form.errors.amount;
    }
    // The picker only produces valid dates, but validation at the boundary
    // is cheap insurance against a bad value sneaking in from elsewhere.
    if (!isValidISODate(date)) next.date = t.form.errors.date;
    if (kind === 'transfer') {
      if (!accountId) next.account = t.form.errors.from;
      if (!toAccountId) next.toAccount = t.form.errors.to;
      else if (accountId === toAccountId) next.toAccount = t.form.errors.same;
    }

    let split: SplitShare[] | null = null;
    if (canSplit && splitDrafts.length > 0) {
      const shares = resolveShares(parsedAmount || 0, splitDrafts, splitCustom);
      const problem = shareProblem(parsedAmount || 0, shares);
      if (problem) next.split = t.splits.errors[problem];
      else split = shares;
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    return {
      kind,
      // A blank name falls back to the category ("Petrol"), so the common entry needs no typing.
      title: title.trim() || (kind === 'transfer' ? 'Transfer' : categoryMeta.label),
      amount: Math.round(parsedAmount * 100) / 100, // avoid 0.1 + 0.2 style float noise
      category: kind === 'expense' ? expenseCategory : kind === 'income' ? incomeCategory : TRANSFER_CATEGORY,
      date,
      note: note.trim(),
      accountId,
      toAccountId: kind === 'transfer' ? toAccountId : null,
      // Editing keeps the link to the rule that made it; a hand-typed entry has none.
      recurringId: existing?.recurringId ?? rule?.id ?? null,
      loanId: existing?.loanId ?? loan?.id ?? rule?.loanId ?? null,
      // The tag only makes sense on money set aside; switching to a plain expense drops it.
      goalId: isSetAside ? goalId : null,
      // Lesson 38: null clears a split that was removed; a settle-up keeps whose it was when edited.
      split,
      settledWith: kind === 'income' ? (existing?.settledWith ?? null) : null,
      // Lesson 40: the bank reference stays with the entry, so the same SMS is never added twice.
      smsRef: existing?.smsRef ?? smsDraft?.smsRef ?? null,
      // Phase C: the SMS's own payee name, so the next SMS from it learns from this entry.
      smsPayee: existing?.smsPayee ?? smsDraft?.smsPayee ?? null,
      // Lesson 48: income never counts towards a section (the picker is hidden for it).
      taxSection: offerTax ? taxSection : null,
      // null, not [], when there are none: absent and empty read the same everywhere.
      tags: tags.length > 0 ? tags : null,
      // Lesson 52: only a petrol entry keeps a reading; switching the category drops it.
      odometer: isFuelEntry && Number(odometer) > 0 ? Number(odometer) : null,
      litres: isFuelEntry && Number(litres) > 0 ? Math.round(Number(litres) * 100) / 100 : null,
      vehicle: isFuelEntry && vehicle.trim() ? vehicle.trim() : null,
      holdingId: offerHolding ? holdingId : null,
    };
  }

  /** Fills the form from a quick pick; Save stays a separate, deliberate tap. */
  function applyPick(pick: QuickPick) {
    setTitle(pick.title);
    setAmount(String(pick.amount));
    if (kind === 'income') setIncomeCategory(pick.category);
    else setExpenseCategory(pick.category);
    // An account deleted since then is skipped; the form keeps its own default.
    if (pick.accountId && accounts.some((item) => item.id === pick.accountId)) setAccountId(pick.accountId);
    setPickerOpen(false);
    setErrors({});
  }

  async function onSave() {
    const input = validate();
    if (!input) return;

    try {
      // .unwrap() turns the thunk result into a normal promise: it resolves
      // with the payload on success and THROWS the rejectValue on failure,
      // so we can use ordinary try/catch here.
      if (expenseId) {
        await dispatch(updateExpense({ id: expenseId, changes: input })).unwrap();
      } else {
        await dispatch(addExpense(input)).unwrap();
      }
      // Lesson 40, phase B: the SMS this entry came from is done; off the phone's list and its notification.
      const smsId = route.params?.smsId;
      if (smsId) {
        dismissSms(smsId);
        dispatch(smsDismissed(smsId));
      }
      releaseGuard();
      navigation.goBack();
      // One quiet line after the sheet closes (lesson 32): the save used to give no feedback at
      // all. The toast outlives this screen because its provider sits above the navigator.
      toast.show({ title: `${expenseId ? copy.updated : copy.saved} · ${formatCurrency(input.amount)}` });
    } catch (error) {
      void dialog.alert(t.common.couldNotSave, String(error), { tone: 'danger' });
    }
  }

  async function onDelete() {
    if (!expenseId) return;
    // confirm() resolves with a boolean, so "are you sure?" reads as plain
    // sequential code instead of a callback buried in a button config.
    const confirmed = await dialog.confirm({
      title: t.form.deleteTitle[kind],
      message: t.common.cannotUndo,
      confirmLabel: t.common.delete,
      destructive: true,
      icon: 'trash-outline',
    });
    if (!confirmed) return;
    try {
      await dispatch(deleteExpense(expenseId)).unwrap();
      releaseGuard();
      navigation.goBack();
      toast.show({ title: t.form.deleted, icon: 'trash-outline', tint: 'neutral' });
    } catch (error) {
      void dialog.alert(t.common.couldNotDelete, String(error), { tone: 'danger' });
    }
  }

  return (
    // The stack header protects the top; we only need the bottom edge.
    <Screen scroll edges={['bottom']}>
      <View style={styles.kindRow}>
        <Segmented
          options={kindOptions(t)}
          value={kind}
          onChange={(next) => {
            setKind(next);
            setPickerOpen(false);
          }}
        />
      </View>
      {loan ? (
        <Text style={styles.loanNote}>
          Payment towards {loan.title}
          {loan.party ? ` (${loan.party})` : ''}
        </Text>
      ) : null}
      {rule ? <Text style={styles.loanNote}>Entry for “{rule.title}” · pick the day you actually paid</Text> : null}

      {/* ----- Hero: the amount (the one thing people always know) and the day, together ----- */}
      <Gradient tone="hero" style={[styles.hero, errors.amount ? styles.heroError : null]}>
        <Text style={styles.heroLabel}>{copy.amountLabel}</Text>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>{currencySymbol()}</Text>
          {/* The input SHOWS the grouped amount ("12,500") but the state holds the raw digits:
              `sanitizeAmountInput` strips the commas straight back out of whatever comes in, so
              the round trip (raw -> grouped -> typed -> raw) is lossless and `Number(amount)`
              never sees a comma. Typing happens at the end of the number, where a controlled
              value that changes length keeps the cursor where the user expects it. */}
          <TextInput
            value={formatAmountDraft(amount)}
            onChangeText={(text) => setAmount(sanitizeAmountInput(text))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.onPrimaryMuted}
            style={styles.amountInput}
            autoFocus={!expenseId}
            selectTextOnFocus
            accessibilityLabel={copy.amountLabel}
          />
        </View>
        {errors.amount ? <Text style={styles.heroErrorText}>{errors.amount}</Text> : null}
        <DayChips value={date} onChange={setDate} error={errors.date} />
      </Gradient>

      {/* Lesson 39: shown until an amount is typed, then out of the way. */}
      {offerPicks && !amount ? <QuickPickChips picks={picks} onPick={applyPick} /> : null}

      {/* ----- Details: ONE card. Line 1 = category pill + title, line 2 = note ----- */}
      <View style={styles.card}>
        <View style={[styles.line, errors.title ? styles.lineBad : null]}>
          {kind === 'transfer' ? (
            <View style={[styles.transferIcon, { backgroundColor: categoryFill(TRANSFER_META) }]}>
              <Ionicons name={TRANSFER_META.icon} size={18} color={TRANSFER_META.color} />
            </View>
          ) : (
            <CategoryPill
              meta={categoryMeta}
              open={pickerOpen}
              onPress={() => setPickerOpen(!pickerOpen)}
              accessibilityLabel={
                kind === 'income' ? t.form.sourceLabel(categoryMeta.label) : t.form.categoryLabel(categoryMeta.label)
              }
            />
          )}
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={kind === 'transfer' ? copy.titlePlaceholder : t.form.nameIt(categoryMeta.label)}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            returnKeyType="done"
            accessibilityLabel={kind === 'transfer' ? t.form.noteLabel : copy.titlePlaceholder}
          />
        </View>
        {errors.title ? <Text style={styles.fieldError}>{errors.title}</Text> : null}
        {pickerOpen && kind !== 'transfer' ? (
          <View style={styles.choices}>
            <CategoryChoices
              options={pickerOptions}
              value={category}
              onPick={(id) => {
                setCategory(id);
                setPickerOpen(false);
              }}
            />
          </View>
        ) : null}
        <View style={[styles.line, styles.lineDivider]}>
          <Ionicons name="document-text-outline" size={18} color={colors.textMuted} style={styles.noteIcon} />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t.form.note}
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            maxLength={200}
            accessibilityLabel={t.form.noteLabel}
          />
        </View>
      </View>
      {/* "Other" doubles as the door to custom categories: name one and it is
          created, saved and selected in one step (lesson 13). */}
      {kind === 'expense' && expenseCategory === 'other' ? <NewCategoryPanel onCreated={setExpenseCategory} /> : null}

      {/* ----- Accounts: where the money moved (lesson 15) ----- */}
      <AccountPicker
        label={copy.accountLabel}
        value={accountId}
        onChange={setAccountId}
        allowNone={kind !== 'transfer'}
        exclude={kind === 'transfer' ? toAccountId : undefined}
        // "Received into" a credit card is rare: no empty cards strip on income (audit L12).
        showCards={kind !== 'income'}
        error={errors.account}
      />
      {kind === 'transfer' ? (
        <AccountPicker
          label={t.form.to}
          value={toAccountId}
          onChange={setToAccountId}
          allowNone={false}
          exclude={accountId}
          error={errors.toAccount}
        />
      ) : null}
      {/* Lesson 21: savings, investments and transfers can count towards a goal. */}
      {isSetAside ? <GoalPicker value={goalId} onChange={setGoalId} /> : null}
      {/* Lesson 54: which investment this money went into or came out of. */}
      {offerHolding ? <HoldingPicker value={holdingId} onChange={setHoldingId} /> : null}
      {/* Lesson 48: counts towards 80C / 80D / NPS on the Tax saving screen. */}
      {offerTax ? <TaxSectionPicker value={taxSection} onChange={setTaxSection} /> : null}
      {/* Lesson 52: the odometer turns petrol entries into mileage and cost per km. */}
      {isFuelEntry ? (
        <FuelFields
          odometer={odometer}
          litres={litres}
          vehicle={vehicle}
          onOdometer={setOdometer}
          onLitres={setLitres}
          onVehicle={setVehicle}
        />
      ) : null}
      {/* Lesson 49: a trip, a wedding: totals across categories on Settings › Tags & events. */}
      <TagEditor value={tags} onChange={setTags} />
      {/* Lesson 38: who else this bill was for. Removing the last person closes the card. */}
      {canSplit && splitDrafts.length > 0 ? (
        <SplitEditor
          total={Number(amount) || 0}
          drafts={splitDrafts}
          custom={splitCustom}
          onChange={(drafts, custom) => {
            setSplitDrafts(drafts);
            setSplitCustom(drafts.length > 0 && custom);
          }}
          error={errors.split}
        />
      ) : null}

      {/* marginTop: 'auto' pushes the buttons to the bottom on tall screens
          and lets them scroll naturally on short ones. */}
      <View style={styles.footer}>
        <Button
          title={expenseId ? t.common.saveChanges : copy.save}
          icon={expenseId ? 'checkmark' : 'add'}
          iconPosition="left"
          onPress={onSave}
          loading={mutating}
        />
        {/* Secondary actions share one wrapping row of small buttons instead of a full-width button each. */}
        <View style={styles.extras}>
          {canSplit && splitDrafts.length === 0 ? (
            <Button
              title={t.splits.splitBill}
              size="sm"
              variant="ghost"
              icon="people-outline"
              iconPosition="left"
              onPress={() => setSplitDrafts([{ name: '', amount: '' }])}
            />
          ) : null}
          {/* A new expense only: one date and account, many lines. */}
          {!expenseId && kind === 'expense' ? (
            <Button
              title={t.form.addSeveral}
              size="sm"
              variant="ghost"
              icon="layers-outline"
              iconPosition="left"
              onPress={() => {
                releaseGuard();
                navigation.replace('AddMultipleExpenses');
              }}
            />
          ) : null}
          {/* Hands the template half to the rule form (lesson 18); the schedule is chosen there. */}
          <Button
            title={t.form.repeatMonthly}
            size="sm"
            variant="ghost"
            icon="repeat-outline"
            iconPosition="left"
            onPress={() =>
              navigation.navigate('AddEditRecurring', {
                prefill: {
                  kind,
                  title: title.trim(),
                  amount: Number(amount) || 0,
                  category:
                    kind === 'expense' ? expenseCategory : kind === 'income' ? incomeCategory : TRANSFER_CATEGORY,
                  accountId,
                  toAccountId: kind === 'transfer' ? toAccountId : null,
                  note: note.trim(),
                  goalId: isSetAside ? goalId : null,
                },
              })
            }
          />
          {expenseId ? (
            <Button
              title={t.common.delete}
              size="sm"
              variant="danger"
              icon="trash-outline"
              iconPosition="left"
              onPress={onDelete}
              disabled={mutating}
            />
          ) : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kindRow: { alignItems: 'center', marginBottom: spacing.md },
  loanNote: {
    textAlign: 'center',
    color: colors.primaryLight,
    fontSize: typography.small,
    fontWeight: '600',
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
  },
  hero: {
    borderRadius: radius.hero,
    borderWidth: 1,
    borderColor: 'transparent',
    padding: 16,
    marginBottom: spacing.md,
  },
  heroError: { borderColor: colors.danger },
  heroLabel: { ...type.label, color: colors.onPrimaryMuted },
  heroErrorText: { ...type.caption, color: colors.dangerSoft, marginTop: spacing.xs },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  currency: { fontSize: 24, fontWeight: '600', color: colors.onPrimaryMuted },
  amountInput: {
    flex: 1,
    fontSize: 38,
    fontWeight: '700',
    color: colors.white,
    textAlign: 'left',
    padding: 0, // Android adds its own padding; keep the number flush
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadow.card,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
  },
  lineDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  lineBad: { backgroundColor: colors.dangerSoft },
  transferIcon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, height: 38, padding: 0, color: colors.text, ...type.listTitle },
  noteIcon: { width: 38, textAlign: 'center' },
  fieldError: { ...type.caption, color: colors.danger, paddingHorizontal: spacing.md, paddingBottom: 6 },
  choices: { paddingHorizontal: spacing.sm + 2, paddingBottom: 6 },
  footer: { marginTop: 'auto', paddingTop: spacing.xs, gap: spacing.sm },
  extras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
