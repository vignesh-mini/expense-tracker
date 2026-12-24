/**
 * Sinking funds on screen (lesson 44): the Goals screen gives yearly expenses
 * their own card with what they need this month, and the goal form saves
 * "Repeats every year". Real store and selectors; only the service and today
 * are mocked.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { renderWithProviders, seedStore, transaction } from '@/test-utils/render';
import { addGoal } from '../goalsService';
import { goalsLive } from '../goalsSlice';
import { AddEditGoalScreen } from '../screens/AddEditGoalScreen';
import { GoalsScreen } from '../screens/GoalsScreen';
import type { Goal } from '../types';

jest.mock('@/utils/format', () => ({ ...jest.requireActual('@/utils/format'), todayISO: () => '2026-12-14' }));
jest.mock('../goalsService', () => ({
  ...jest.requireActual('../goalsService'),
  addGoal: jest.fn(async (_uid: string, input: object) => ({ id: 'new', createdAt: '', updatedAt: '', ...input })),
}));
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
}));

type ListProps = NativeStackScreenProps<RootStackParamList, 'Goals'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AddEditGoal'>;

const base: Goal = {
  id: 'ins',
  title: 'Car insurance',
  targetAmount: 12000,
  targetDate: '2026-03-15',
  startingAmount: 0,
  icon: 'car-outline',
  color: '#0B8A5F',
  note: '',
  closed: false,
  repeatYearly: true,
  createdAt: '',
  updatedAt: '',
};

describe('GoalsScreen with a sinking fund', () => {
  it('shows yearly expenses apart, with what this month still needs', async () => {
    const store = seedStore({
      transactions: [
        // paid for LAST year's bill: does not count
        transaction({ id: 'old', amount: 8000, category: 'savings', date: '2026-02-01', goalId: 'ins' }),
        transaction({ id: 'dec', amount: 1000, category: 'savings', date: '2026-12-02', goalId: 'ins' }),
      ],
    });
    store.dispatch(
      goalsLive.received([base, { ...base, id: 'bike', title: 'Bike', repeatYearly: false, targetDate: null }]),
    );
    const navigation = { navigate: jest.fn(), setOptions: jest.fn() } as unknown as ListProps['navigation'];
    await renderWithProviders(
      <GoalsScreen navigation={navigation} route={{ key: 'k', name: 'Goals' } as ListProps['route']} />,
      store,
    );
    expect(screen.getByText('Yearly expenses')).toBeTruthy();
    // 12,000 over Dec..Mar = 3,000 for this month; 1,000 of it is already in.
    expect(screen.getByText('Put aside ₹3,000.00 a month · ₹2,000.00 still this month')).toBeTruthy();
    expect(screen.getByText('Saving for')).toBeTruthy(); // the plain goal keeps its own card
  });
});

describe('AddEditGoalScreen repeat yearly', () => {
  it('saves a yearly expense with its date', async () => {
    const navigation = { goBack: jest.fn() } as unknown as FormProps['navigation'];
    await renderWithProviders(
      <AddEditGoalScreen navigation={navigation} route={{ key: 'k', name: 'AddEditGoal' } as FormProps['route']} />,
    );
    await fireEvent.changeText(screen.getByPlaceholderText('Emergency fund'), 'School fees');
    await fireEvent.changeText(screen.getByPlaceholderText('100000'), '24000');
    await fireEvent.press(screen.getByText('By a date'));
    await fireEvent.press(screen.getByText('Repeats every year (a yearly expense)'));
    await fireEvent.press(screen.getByText('Add goal'));
    expect(addGoal).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        title: 'School fees',
        targetAmount: 24000,
        repeatYearly: true,
        targetDate: '2027-06-12',
      }),
    );
  });
});
