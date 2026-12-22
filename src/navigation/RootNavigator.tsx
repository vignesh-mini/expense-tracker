import Ionicons from '@expo/vector-icons/Ionicons';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Pressable, View } from 'react-native';
import { useAppSelector } from '@/app/hooks';
import { useOfflineCache } from '@/app/useOfflineCache';
import { ConnectivityBanner } from '@/components/ConnectivityBanner';
import { LoadingScreen } from '@/components/LoadingScreen';
import { selectAuthStatus } from '@/features/auth/authSlice';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { SignUpScreen } from '@/features/auth/screens/SignUpScreen';
import { useAuthListener } from '@/features/auth/useAuthListener';
import { BudgetScreen } from '@/features/budgets/screens/BudgetScreen';
import { CategoriesScreen } from '@/features/categories/screens/CategoriesScreen';
import { AddEditExpenseScreen } from '@/features/expenses/screens/AddEditExpenseScreen';
import { AddMultipleExpensesScreen } from '@/features/expenses/screens/AddMultipleExpensesScreen';
import { CategoryExpensesScreen } from '@/features/expenses/screens/CategoryExpensesScreen';
import { ImportExpensesScreen } from '@/features/expenses/screens/ImportExpensesScreen';
import { colors, fonts } from '@/theme';
import { AccountsScreen } from '@/features/accounts/screens/AccountsScreen';
import { AddEditAccountScreen } from '@/features/accounts/screens/AddEditAccountScreen';
import { SetBalancesScreen } from '@/features/accounts/screens/SetBalancesScreen';
import { NotificationsScreen } from '@/features/notifications/screens/NotificationsScreen';
import { AddEditRecurringScreen } from '@/features/recurring/screens/AddEditRecurringScreen';
import { RecurringScreen } from '@/features/recurring/screens/RecurringScreen';
import { AddEditLoanScreen } from '@/features/loans/screens/AddEditLoanScreen';
import { LoanDetailScreen } from '@/features/loans/screens/LoanDetailScreen';
import { LoansScreen } from '@/features/loans/screens/LoansScreen';
import { DataToolsScreen } from '@/features/settings/screens/DataToolsScreen';
import { AddEditGoalScreen } from '@/features/goals/screens/AddEditGoalScreen';
import { GoalsScreen } from '@/features/goals/screens/GoalsScreen';
import { HouseholdScreen } from '@/features/household/screens/HouseholdScreen';
import { BackupScreen } from '@/features/backup/screens/BackupScreen';
import { ReportsScreen } from '@/features/reports/screens/ReportsScreen';
import { DeleteAccountScreen } from '@/features/profile/screens/DeleteAccountScreen';
import { ProfileScreen } from '@/features/profile/screens/ProfileScreen';
import { AppTabs } from './AppTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * The close button of a modal form (release audit M18). A `presentation: 'modal'`
 * sheet on iOS has no back arrow, and the swipe-down is intercepted while the
 * form is dirty, so without this there was no visible way out. `headerLeft`
 * REPLACES the native back button, so Android gets the same cross: a sheet is
 * closed, not "gone back from". It only calls goBack(); the form's unsaved-draft
 * guard still intercepts that and asks first.
 */
function HeaderClose({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1, paddingRight: 4 })}
      accessibilityRole="button"
      accessibilityLabel="Close"
    >
      <Ionicons name="close" size={26} color={colors.text} />
    </Pressable>
  );
}

/**
 * The "protected routes" pattern for mobile.
 *
 * Instead of checking `isLoggedIn` inside every screen, we render DIFFERENT
 * screen groups depending on auth status. When the user signs out, the app
 * screens are unmounted and React Navigation lands on Login automatically;
 * there is no way to navigate to a screen that is not rendered.
 */
export function RootNavigator() {
  useAuthListener();
  // Lesson 23: restore the offline cache for the signed-in user and keep it written.
  useOfflineCache();
  const status = useAppSelector(selectAuthStatus);

  // Firebase has not restored the session yet: show a splash instead of
  // flashing the login screen at an already-signed-in user.
  if (status === 'checking') {
    return <LoadingScreen message="Checking your session..." />;
  }

  return (
    // A plain View so the offline strip can sit above every screen, including tab screens.
    <View style={{ flex: 1 }}>
      <ConnectivityBanner />
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.family, fontWeight: '700', fontSize: 18 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      >
        {status === 'signedOut' ? (
          <Stack.Group screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="SignUp" component={SignUpScreen} />
          </Stack.Group>
        ) : (
          <Stack.Group>
            <Stack.Screen name="Tabs" component={AppTabs} options={{ headerShown: false }} />
            <Stack.Screen
              name="AddEditExpense"
              component={AddEditExpenseScreen}
              // Options can be a function of the route, so the same screen gets
              // a different title for "add" vs "edit".
              options={({ route, navigation }) => ({
                presentation: 'modal',
                // The form refines this with setOptions once the user picks a kind.
                title: route.params?.expenseId ? 'Edit transaction' : 'Add expense',
                headerLeft: () => <HeaderClose onPress={navigation.goBack} />,
              })}
            />
            <Stack.Screen
              name="AddMultipleExpenses"
              component={AddMultipleExpensesScreen}
              options={({ navigation }) => ({
                presentation: 'modal',
                title: 'Add many expenses',
                headerLeft: () => <HeaderClose onPress={navigation.goBack} />,
              })}
            />
            <Stack.Screen name="Budget" component={BudgetScreen} options={{ title: 'Monthly budget' }} />
            <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: 'Categories' }} />
            <Stack.Screen
              name="ImportExpenses"
              component={ImportExpensesScreen}
              options={{ title: 'Import from notes' }}
            />
            {/* The real title (the category's label) is set by the screen itself via setOptions. */}
            <Stack.Screen name="CategoryExpenses" component={CategoryExpensesScreen} options={{ title: 'Expenses' }} />
            <Stack.Screen name="Accounts" component={AccountsScreen} options={{ title: 'Accounts' }} />
            <Stack.Screen name="SetBalances" component={SetBalancesScreen} options={{ title: 'Set balances' }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
            {/* The same words as the Settings row that opens it (audit L11). */}
            <Stack.Screen name="Recurring" component={RecurringScreen} options={{ title: 'Recurring & reminders' }} />
            <Stack.Screen
              name="AddEditRecurring"
              component={AddEditRecurringScreen}
              options={({ route }) => ({ title: route.params?.ruleId ? 'Edit rule' : 'New rule' })}
            />
            <Stack.Screen name="Loans" component={LoansScreen} options={{ title: 'Loans & debts' }} />
            {/* The real title (the loan's name) is set by the screen itself via setOptions. */}
            <Stack.Screen name="LoanDetail" component={LoanDetailScreen} options={{ title: 'Loan' }} />
            <Stack.Screen
              name="AddEditLoan"
              component={AddEditLoanScreen}
              options={({ route }) => ({ title: route.params?.loanId ? 'Edit loan' : 'New loan' })}
            />
            <Stack.Screen name="DataTools" component={DataToolsScreen} options={{ title: 'Data tools' }} />
            <Stack.Screen name="Goals" component={GoalsScreen} options={{ title: 'Savings goals' }} />
            <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: 'Reports & export' }} />
            <Stack.Screen name="Backup" component={BackupScreen} options={{ title: 'Backup & restore' }} />
            <Stack.Screen name="Household" component={HouseholdScreen} options={{ title: 'Household' }} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
            <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ title: 'Delete account' }} />
            <Stack.Screen
              name="AddEditGoal"
              component={AddEditGoalScreen}
              options={({ route }) => ({ title: route.params?.goalId ? 'Edit goal' : 'New goal' })}
            />
            <Stack.Screen
              name="AddEditAccount"
              component={AddEditAccountScreen}
              options={({ route }) => ({ title: route.params?.accountId ? 'Edit account' : 'Add account' })}
            />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </View>
  );
}
