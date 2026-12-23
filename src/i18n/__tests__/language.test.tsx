/**
 * Lesson 35: one switch, everything follows. The category NAME comes from a
 * selector, "Today" from the date helper, the row caption from useT; all three
 * must change together when the language does.
 */
import { act, screen } from '@testing-library/react-native';
import { FirebaseError } from 'firebase/app';
import { parseBackup } from '@/features/backup/backup';
import { selectCategoryMetaMap } from '@/features/categories/selectors';
import { selectLedgerScope } from '@/features/household/selectors';
import { ExpenseItem } from '@/features/expenses/components/ExpenseItem';
import { toErrorMessage } from '@/services/firebaseErrors';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { formatDayHeading, todayISO } from '@/utils/format';
import { applyLanguage } from '../languageSlice';
import { currentLanguage, setCurrentLanguage } from '../locale';

jest.mock('../languageService', () => ({ saveLanguage: jest.fn(async () => {}) }));

// The date helpers read a module value; put it back so other tests in this worker stay English.
afterEach(() => setCurrentLanguage('en'));

describe('switching to Tamil', () => {
  it('renames built-in categories in the shared registry, and leaves custom names alone', () => {
    const store = seedStore();
    applyLanguage(store.dispatch, 'ta');
    const map = selectCategoryMetaMap(store.getState());
    expect(map.groceries.label).toBe('மளிகை');
    expect(map.salary.label).toBe('சம்பளம்');
    expect(currentLanguage()).toBe('ta');
  });

  it('speaks Tamil in "Today" and in a rendered row, live', async () => {
    const store = seedStore({ pendingIds: ['tea'] });
    const tea = transaction({ id: 'tea', title: 'Tea', category: 'groceries', date: todayISO() });
    await renderWithProviders(<ExpenseItem expense={tea} onPress={jest.fn()} />, store);
    expect(screen.getByText(/Groceries/)).toBeTruthy();

    await act(async () => applyLanguage(store.dispatch, 'ta'));
    expect(screen.getByText(/மளிகை/)).toBeTruthy();
    expect(screen.getByText(/Sync ஆகவில்லை/)).toBeTruthy();
    expect(formatDayHeading(todayISO())).toBe('இன்று');
  });

  it('shows an unnamed entry (title saved as the English category) in Tamil, once', async () => {
    const store = seedStore();
    applyLanguage(store.dispatch, 'ta');
    const other = transaction({ id: 'o', title: 'Other', category: 'other', date: '2026-12-01' });
    await renderWithProviders(<ExpenseItem expense={other} onPress={jest.fn()} />, store);
    // The title becomes மற்றவை, so the caption stops repeating the category.
    expect(screen.getAllByText(/மற்றவை/)).toHaveLength(1);
    expect(screen.queryByText('Other')).toBeNull();
  });

  it('reads messages built outside React (errors, backup reasons, ledger labels) in Tamil', () => {
    const store = seedStore();
    applyLanguage(store.dispatch, 'ta');
    expect(toErrorMessage(new FirebaseError('auth/invalid-credential', 'raw'))).toBe('Email அல்லது password தவறு.');
    expect(parseBackup('{')).toMatchObject({ ok: false, reason: 'இது JSON கோப்பு இல்லை.' });
    // A selector that builds words takes the language as an input, so a switch recomputes it.
    expect(selectLedgerScope(store.getState())?.label).toBe('என் கணக்கு');
  });
});
