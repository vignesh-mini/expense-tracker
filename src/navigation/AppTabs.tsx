import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useBankSms } from '@/features/sms/useBankSms';
import { useAccountsLoader } from '@/features/accounts/useAccountsLoader';
import { useBudgetAlerts } from '@/features/budgets/useBudgetAlerts';
import { useSpendingAlerts } from '@/features/dashboard/useSpendingAlerts';
import { HomeScreen } from '@/features/home/screens/HomeScreen';
import { useExpensesLoader } from '@/features/expenses/useExpensesLoader';
import { useGoalsLoader } from '@/features/goals/useGoalsLoader';
import { useHoldingsLoader } from '@/features/investments/useHoldingsLoader';
import { useHouseholdLoader } from '@/features/household/useHouseholdLoader';
import { useLoansLoader } from '@/features/loans/useLoansLoader';
import { useNotificationsSync } from '@/features/notifications/useNotificationsSync';
import { useProfileLoader } from '@/features/profile/useProfileLoader';
import { useRecurringProcessor } from '@/features/recurring/useRecurringProcessor';
import { useDismissedRepeats } from '@/features/recurring/useDismissedRepeats';
import { useEmergencyTarget } from '@/features/accounts/useEmergencyTarget';
import { useCategoriesLoader } from '@/features/categories/useCategoriesLoader';
import { DashboardScreen } from '@/features/dashboard/screens/DashboardScreen';
import { ExpensesListScreen } from '@/features/expenses/screens/ExpensesListScreen';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { colors } from '@/theme';
import { FloatingTabBar } from './FloatingTabBar';
import type { AppTabsParamList } from './types';
import { useT } from '@/i18n';

const Tabs = createBottomTabNavigator<AppTabsParamList>();

/** The main signed-in experience: three tabs along the bottom. */
export function AppTabs() {
  // Lives here because this component exists exactly as long as the user is
  // signed in, and is the parent of every screen that can change spending.
  // Lesson 23: every list below is a live Firestore subscription for as long as these tabs exist.
  // Lesson 25: first, because it decides WHICH ledger the loaders below subscribe to.
  useHouseholdLoader();
  useExpensesLoader();
  useBudgetAlerts();
  useSpendingAlerts();
  useCategoriesLoader();
  useAccountsLoader();
  useNotificationsSync();
  useRecurringProcessor();
  useDismissedRepeats();
  useEmergencyTarget();
  useLoansLoader();
  useGoalsLoader();
  useHoldingsLoader();
  useProfileLoader();
  // Lesson 40: bank SMS waiting on the phone, and opening one from its notification.
  useBankSms();

  // Lesson 35: tab labels follow the language; this component re-renders when it changes.
  const t = useT();
  return (
    <Tabs.Navigator
      initialRouteName="Home"
      // Replace the stock bar with our own (see FloatingTabBar.tsx).
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        // Header blends into the page.
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { fontWeight: '800', color: colors.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {/* Home draws its own greeting row, so the navigator header is off for it. */}
      <Tabs.Screen name="Home" component={HomeScreen} options={{ title: t.tabs.home, headerShown: false }} />
      {/* Lesson 27: draws its own 26/800 title, like Insights. */}
      <Tabs.Screen
        name="Expenses"
        component={ExpensesListScreen}
        options={{ title: t.tabs.expenses, headerShown: false }}
      />
      {/* Lesson 27: the tab reads "Insights" and draws its own title row; the route keeps its name. */}
      <Tabs.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: t.tabs.insights, headerShown: false }}
      />
      <Tabs.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: t.tabs.settings, headerShown: false }}
      />
    </Tabs.Navigator>
  );
}
