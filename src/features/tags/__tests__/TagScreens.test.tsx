/**
 * Tags end to end (lesson 49): the form adds a typed tag and a suggested one
 * and saves them; the tag screen totals your share across categories. Real
 * store and selectors; only the expense service and navigation are mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { addExpense } from '@/features/expenses/expensesService';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import type { RootStackParamList } from '@/navigation/types';
import { account, renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { TagDetailScreen } from '../screens/TagDetailScreen';
import { TagsScreen } from '../screens/TagsScreen';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-24' }));
jest.mock('@/features/expenses/expensesService', () => ({
  ...jest.requireActual('@/features/expenses/expensesService'),
  addExpense: jest.fn(async (_uid: string, input: object) => ({ id: 'new', ...input, createdAt: '', updatedAt: '' })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditExpense'>;
type TagsProps = NativeStackScreenProps<RootStackParamList, 'Tags'>;
type DetailProps = NativeStackScreenProps<RootStackParamList, 'TagDetail'>;

const tripEntries = [
  transaction({
    id: 'hotel',
    title: 'Hotel',
    amount: 8000,
    category: 'shopping',
    date: '2026-11-20',
    tags: ['Goa trip'],
  }),
  transaction({ id: 'fuel', title: 'Fuel', amount: 3000, category: 'petrol', date: '2026-11-19', tags: ['Goa trip'] }),
  transaction({ id: 'tea', title: 'Tea', amount: 20, category: 'food', date: '2026-12-01' }),
];

describe('TagEditor on the form', () => {
  it('adds a typed tag and a suggested one, and saves both', async () => {
    const navigation = {
      goBack: jest.fn(),
      setOptions: jest.fn(),
      replace: jest.fn(),
    } as unknown as FormProps['navigation'];
    await renderWithProviders(
      <AddEditExpenseScreen
        navigation={navigation}
        route={{ key: 'k', name: 'AddEditExpense' } as FormProps['route']}
      />,
      seedStore({ accounts: [account('bank', 'bank', 0, 'Bank')], transactions: tripEntries }),
    );
    await fireEvent.changeText(screen.getByPlaceholderText('0'), '450');
    await fireEvent.press(screen.getByLabelText('Add tag Goa trip')); // the suggestion
    await fireEvent.changeText(screen.getByLabelText('Add a tag, e.g. Goa trip'), '  Beach day ');
    await fireEvent(screen.getByLabelText('Add a tag, e.g. Goa trip'), 'submitEditing');
    await fireEvent.press(screen.getByText('Add expense'));
    expect(addExpense).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ amount: 450, tags: ['Goa trip', 'Beach day'] }),
    );
  });
});

describe('tag screens', () => {
  it('lists tags with their totals and opens one in full', async () => {
    const navigate = jest.fn();
    const store = seedStore({ transactions: tripEntries });
    await renderWithProviders(
      <TagsScreen
        navigation={{ navigate } as unknown as TagsProps['navigation']}
        route={{ key: 'k', name: 'Tags' } as TagsProps['route']}
      />,
      store,
    );
    await fireEvent.press(screen.getByText('Goa trip'));
    expect(navigate).toHaveBeenCalledWith('TagDetail', { tagKey: 'goa trip' });
  });

  it('totals a tag across categories', async () => {
    const navigation = { navigate: jest.fn(), setOptions: jest.fn() } as unknown as DetailProps['navigation'];
    await renderWithProviders(
      <TagDetailScreen
        navigation={navigation}
        route={{ key: 'k', name: 'TagDetail', params: { tagKey: 'goa trip' } } as DetailProps['route']}
      />,
      seedStore({ transactions: tripEntries }),
    );
    expect(screen.getByText('₹11,000.00')).toBeTruthy();
    expect(screen.getByText(/2 days · 2 entries/)).toBeTruthy();
    expect(screen.getByText('73%')).toBeTruthy(); // shopping's share
  });
});
