import Ionicons from '@expo/vector-icons/Ionicons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { useBudgetAlerts } from '@/features/budgets/useBudgetAlerts';
import { DashboardScreen } from '@/features/dashboard/screens/DashboardScreen';
import { ExpensesListScreen } from '@/features/expenses/screens/ExpensesListScreen';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { colors } from '@/theme';
import type { AppTabsParamList } from './types';

const Tabs = createBottomTabNavigator<AppTabsParamList>();

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<keyof AppTabsParamList, { active: IoniconName; inactive: IoniconName }> = {
  Expenses: { active: 'wallet', inactive: 'wallet-outline' },
  Dashboard: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

/** The main signed-in experience: three tabs along the bottom. */
export function AppTabs() {
  // Lives here because this component exists exactly as long as the user is
  // signed in, and is the parent of every screen that can change spending.
  useBudgetAlerts();

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        // Header blends into the page; the tab bar is a slightly lighter strip.
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: { fontWeight: '700', color: colors.text },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons
            name={focused ? TAB_ICONS[route.name].active : TAB_ICONS[route.name].inactive}
            size={size}
            color={color}
          />
        ),
      })}
    >
      <Tabs.Screen name="Expenses" component={ExpensesListScreen} options={{ title: 'Expenses' }} />
      <Tabs.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
    </Tabs.Navigator>
  );
}
