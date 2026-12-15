import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, spacing } from '@/theme';
import type { AppTabsParamList } from './types';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Outline icons only (spec 7): the active tab is marked by its raised mint
 * tile and the colour, not by switching to a filled glyph. These are the
 * Ionicons closest to the spec's Lucide set (house, wallet, three bars, sliders).
 */
const TAB_ICONS: Record<keyof AppTabsParamList, IoniconName> = {
  Home: 'home-outline',
  Expenses: 'wallet-outline',
  Dashboard: 'stats-chart-outline',
  Settings: 'options-outline',
};

/** How far the active tile pops above the pill. */
const POP = 14;
/** The active tile's side. */
const TILE = 50;

/**
 * A CUSTOM tab bar: a floating white pill with the focused tab drawn as a
 * raised tile that pops above it. This is lesson 26's SHAPE kept on purpose
 * (the user preferred it to the spec's flat full-width bar) in Fresh Light's
 * COLOURS: a white pill with the card shadow, a mint tile with an emerald
 * icon, muted icons for the rest. A 3px white ring around the tile separates
 * it from the page where it overhangs the pill.
 *
 * "Liquid glass" (lesson 27): the pill is translucent white with an emerald
 * rim and a thin lit line along its top edge, inset from the rounded corners.
 * (A first try lit the whole top HALF; its hard edge ran through the middle
 * of the icons as a visible seam, so only the edge is lit now.) It is FAKED
 * with layered fills, not a
 * real blur: the bar sits in normal layout flow, so nothing ever scrolls
 * behind it and expo-blur would only blur the plain page colour.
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
      <View style={styles.pill} accessibilityRole="tablist">
        {/* the highlight: light catching the upper edge of the glass */}
        <View style={styles.sheen} pointerEvents="none" />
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
              hitSlop={8}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? options.title ?? route.name}
            >
              {focused ? (
                <View style={styles.tile}>
                  <Ionicons name={icon} size={24} color={colors.primaryLight} />
                </View>
              ) : (
                <Ionicons name={icon} size={24} color={colors.textMuted} />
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
    backgroundColor: 'transparent', // the page shows through around the pill
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: radius.xl,
    backgroundColor: colors.glassFill,
    borderWidth: 1.5,
    borderColor: colors.glassBorder,
    ...shadow.control,
  },
  // Inset by the corner radius so the line never pokes past the curve.
  sheen: {
    position: 'absolute',
    top: 1,
    left: radius.xl,
    right: radius.xl,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: colors.white,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%' },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: Math.round(TILE * 0.32),
    backgroundColor: colors.primarySoft,
    borderWidth: 3,
    borderColor: colors.glassHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -POP }],
    ...shadow.control,
  },
});
