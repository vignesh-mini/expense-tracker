import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, radius } from '@/theme';
import type { AppTabsParamList } from './types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Outline icons only (spec 7): the active tab is marked by the mint pill and
 * the colour, not by switching to a filled glyph. These are the Ionicons
 * closest to the spec's Lucide set (house, wallet, three bars, sliders).
 */
const TAB_ICONS: Record<keyof AppTabsParamList, IoniconName> = {
  Home: 'home-outline',
  Expenses: 'wallet-outline',
  Dashboard: 'stats-chart-outline',
  Settings: 'options-outline',
};

/**
 * A CUSTOM tab bar. Lesson 26 drew a floating dark pill with a raised gradient
 * tile; Fresh Light (lesson 27, spec 8.7) is calmer: a full-width white bar,
 * 68px high, a hairline on top, and the focused tab sits in a 64 x 48 mint
 * pill. (The file keeps its old name so the history in the docs still reads.)
 *
 * React Navigation hands a custom bar three things:
 *   state       which routes exist and which index is focused
 *   descriptors each route's options (title, accessibility label, ...)
 *   navigation  emit() and navigate() for the tab navigator
 * We draw whatever we like and call navigate on press. The `tabPress` event
 * is emitted first so a screen can veto leaving, exactly like the built-in
 * bar does.
 *
 * The bar is in normal layout flow (not absolutely positioned), so the
 * navigator keeps screen content above it automatically. The home-indicator
 * inset is added BELOW the 68px row, so the row itself never shrinks.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const icon = TAB_ICONS[route.name as keyof AppTabsParamList];

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
            >
              <View style={[styles.pill, focused && styles.pillActive]}>
                <Ionicons name={icon} size={22} color={focused ? colors.primaryLight : colors.textMuted} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', height: layout.navHeight },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  // 64 x 48 is the spec's hit box for every item; only the active one is filled.
  pill: { width: 64, height: 48, borderRadius: radius.nav, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primarySoft },
});
