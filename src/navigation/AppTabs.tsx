import Ionicons from '@expo/vector-icons/Ionicons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { ExpensesListScreen } from '@/features/expenses/screens/ExpensesListScreen';
import { StatsScreen } from '@/features/expenses/screens/StatsScreen';
import { SettingsScreen } from '@/features/settings/screens/SettingsScreen';
import { colors } from '@/theme';
import type { AppTabsParamList } from './types';

const Tabs = createBottomTabNavigator<AppTabsParamList>();

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<keyof AppTabsParamList, { active: IoniconName; inactive: IoniconName }> = {
  Expenses: { active: 'wallet', inactive: 'wallet-outline' },
  Stats: { active: 'pie-chart', inactive: 'pie-chart-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

/** The main signed-in experience: three tabs along the bottom. */
export function AppTabs() {
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerTitleStyle: { fontWeight: '700' },
        headerShadowVisible: false,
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
      <Tabs.Screen name="Stats" component={StatsScreen} options={{ title: 'This month' }} />
      <Tabs.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
    </Tabs.Navigator>
  );
}
