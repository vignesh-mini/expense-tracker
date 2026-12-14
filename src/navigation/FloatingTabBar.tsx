import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconTile } from '@/components/IconTile';
import { colors, radius, shadow, spacing } from '@/theme';
import type { AppTabsParamList } from './types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<keyof AppTabsParamList, { active: IoniconName; inactive: IoniconName }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Expenses: { active: 'wallet', inactive: 'wallet-outline' },
  Dashboard: { active: 'stats-chart', inactive: 'stats-chart-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

/** How far the active tile pops above the pill. */
const POP = 14;

/**
 * A CUSTOM tab bar: the floating pill from the Figma file, with the focused
 * tab drawn as a raised gradient tile and the others as plain icons.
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
 * navigator keeps screen content above it automatically. The pop-out tile
 * lives in the wrapper's top padding.
 */
export function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={styles.pill}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const icons = TAB_ICONS[route.name as keyof AppTabsParamList];

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.tab}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
            >
              {focused ? (
                <IconTile icon={icons.active} active size={50} iconSize={24} style={styles.raised} />
              ) : (
                <Ionicons name={icons.inactive} size={24} color={colors.textMuted} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: spacing.md,
    paddingTop: POP + spacing.xs,
    backgroundColor: 'transparent', // the page gradient shows through (lesson 26)
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.edgeHighlight,
    ...shadow.soft,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  raised: { transform: [{ translateY: -POP }] },
});
