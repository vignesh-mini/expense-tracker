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
import { CardDetailScreen } from '@/features/accounts/screens/CardDetailScreen';
import { NetWorthScreen } from '@/features/accounts/screens/NetWorthScreen';
import { EmergencyFundScreen } from '@/features/accounts/screens/EmergencyFundScreen';
import { MonthReviewScreen } from '@/features/review/screens/MonthReviewScreen';
import { YearReviewScreen } from '@/features/review/screens/YearReviewScreen';
import { BillCalendarScreen } from '@/features/calendar/screens/BillCalendarScreen';
import { TaxScreen } from '@/features/tax/screens/TaxScreen';
import { FuelScreen } from '@/features/fuel/screens/FuelScreen';
import { AddEditHoldingScreen } from '@/features/investments/screens/AddEditHoldingScreen';
import { InvestmentsScreen } from '@/features/investments/screens/InvestmentsScreen';
import { TagDetailScreen } from '@/features/tags/screens/TagDetailScreen';
import { TagsScreen } from '@/features/tags/screens/TagsScreen';
import { SetBalancesScreen } from '@/features/accounts/screens/SetBalancesScreen';
import { NotificationsScreen } from '@/features/notifications/screens/NotificationsScreen';
import { AddEditRecurringScreen } from '@/features/recurring/screens/AddEditRecurringScreen';
import { RecurringScreen } from '@/features/recurring/screens/RecurringScreen';
import { AddEditLoanScreen } from '@/features/loans/screens/AddEditLoanScreen';
import { LoanDetailScreen } from '@/features/loans/screens/LoanDetailScreen';
import { LoansScreen } from '@/features/loans/screens/LoansScreen';
import { SmsImportScreen } from '@/features/sms/screens/SmsImportScreen';
import { SettleUpScreen } from '@/features/splits/screens/SettleUpScreen';
import { SplitPersonScreen } from '@/features/splits/screens/SplitPersonScreen';
import { SplitsScreen } from '@/features/splits/screens/SplitsScreen';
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
import { useT } from '@/i18n';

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
  // Lesson 35: every stack header title comes from the dictionary.
  const t = useT();

  // Firebase has not restored the session yet: show a splash instead of
  // flashing the login screen at an already-signed-in user.
  if (status === 'checking') {
    return <LoadingScreen message={t.nav.checkingSession} />;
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
                title: route.params?.expenseId ? t.nav.editTransaction : t.form.titles.expense,
                headerLeft: () => <HeaderClose onPress={navigation.goBack} />,
              })}
            />
            <Stack.Screen
              name="AddMultipleExpenses"
              component={AddMultipleExpensesScreen}
              options={({ navigation }) => ({
                presentation: 'modal',
                title: t.nav.addMany,
                headerLeft: () => <HeaderClose onPress={navigation.goBack} />,
              })}
            />
            <Stack.Screen name="Budget" component={BudgetScreen} options={{ title: t.nav.budget }} />
            <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: t.nav.categories }} />
            <Stack.Screen
              name="ImportExpenses"
              component={ImportExpensesScreen}
              options={{ title: t.nav.importNotes }}
            />
            {/* The real title (the category's label) is set by the screen itself via setOptions. */}
            <Stack.Screen
              name="CategoryExpenses"
              component={CategoryExpensesScreen}
              options={{ title: t.nav.expenses }}
            />
            <Stack.Screen name="Accounts" component={AccountsScreen} options={{ title: t.nav.accounts }} />
            <Stack.Screen name="SetBalances" component={SetBalancesScreen} options={{ title: t.nav.setBalances }} />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ title: t.nav.notifications }}
            />
            {/* The same words as the Settings row that opens it (audit L11). */}
            <Stack.Screen name="Recurring" component={RecurringScreen} options={{ title: t.nav.recurring }} />
            <Stack.Screen
              name="AddEditRecurring"
              component={AddEditRecurringScreen}
              options={({ route }) => ({ title: route.params?.ruleId ? t.nav.editRule : t.nav.newRule })}
            />
            <Stack.Screen name="Loans" component={LoansScreen} options={{ title: t.nav.loans }} />
            {/* The real title (the loan's name) is set by the screen itself via setOptions. */}
            <Stack.Screen name="LoanDetail" component={LoanDetailScreen} options={{ title: t.nav.loan }} />
            {/* Lesson 41: the screen sets its title to the card's name. */}
            <Stack.Screen name="CardDetail" component={CardDetailScreen} options={{ title: t.nav.card }} />
            <Stack.Screen name="MonthReview" component={MonthReviewScreen} options={{ title: t.nav.review }} />
            <Stack.Screen name="YearReview" component={YearReviewScreen} options={{ title: t.nav.yearReview }} />
            <Stack.Screen name="NetWorth" component={NetWorthScreen} options={{ title: t.nav.netWorth }} />
            <Stack.Screen name="EmergencyFund" component={EmergencyFundScreen} options={{ title: t.nav.emergency }} />
            <Stack.Screen name="BillCalendar" component={BillCalendarScreen} options={{ title: t.nav.calendar }} />
            <Stack.Screen name="Tax" component={TaxScreen} options={{ title: t.nav.tax }} />
            <Stack.Screen name="Fuel" component={FuelScreen} options={{ title: t.nav.fuel }} />
            <Stack.Screen name="Investments" component={InvestmentsScreen} options={{ title: t.nav.investments }} />
            <Stack.Screen
              name="AddEditHolding"
              component={AddEditHoldingScreen}
              options={({ route }) => ({ title: route.params?.holdingId ? t.nav.editHolding : t.nav.addHolding })}
            />
            <Stack.Screen name="Tags" component={TagsScreen} options={{ title: t.nav.tags }} />
            <Stack.Screen name="TagDetail" component={TagDetailScreen} options={{ title: t.nav.tag }} />
            {/* Lesson 38: split bills. The person screen sets its title to the name. */}
            <Stack.Screen name="Splits" component={SplitsScreen} options={{ title: t.nav.splits }} />
            <Stack.Screen name="SmsImport" component={SmsImportScreen} options={{ title: t.nav.smsImport }} />
            <Stack.Screen name="SplitPerson" component={SplitPersonScreen} options={{ title: t.nav.splits }} />
            <Stack.Screen
              name="SettleUp"
              component={SettleUpScreen}
              options={({ navigation }) => ({
                presentation: 'modal',
                title: t.nav.settleUp,
                headerLeft: () => <HeaderClose onPress={navigation.goBack} />,
              })}
            />
            <Stack.Screen
              name="AddEditLoan"
              component={AddEditLoanScreen}
              options={({ route }) => ({ title: route.params?.loanId ? t.nav.editLoan : t.nav.newLoan })}
            />
            <Stack.Screen name="DataTools" component={DataToolsScreen} options={{ title: t.nav.dataTools }} />
            <Stack.Screen name="Goals" component={GoalsScreen} options={{ title: t.nav.goals }} />
            <Stack.Screen name="Reports" component={ReportsScreen} options={{ title: t.nav.reports }} />
            <Stack.Screen name="Backup" component={BackupScreen} options={{ title: t.nav.backup }} />
            <Stack.Screen name="Household" component={HouseholdScreen} options={{ title: t.nav.household }} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: t.nav.profile }} />
            <Stack.Screen
              name="DeleteAccount"
              component={DeleteAccountScreen}
              options={{ title: t.nav.deleteAccount }}
            />
            <Stack.Screen
              name="AddEditGoal"
              component={AddEditGoalScreen}
              options={({ route }) => ({ title: route.params?.goalId ? t.nav.editGoal : t.nav.newGoal })}
            />
            <Stack.Screen
              name="AddEditAccount"
              component={AddEditAccountScreen}
              options={({ route }) => ({ title: route.params?.accountId ? t.nav.editAccount : t.nav.addAccount })}
            />
          </Stack.Group>
        )}
      </Stack.Navigator>
    </View>
  );
}
