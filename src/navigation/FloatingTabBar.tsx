import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/Text';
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

/** How far the active tile pops above its slot. */
const POP = 12;
/** The active tile's side. */
const TILE = 50;
/** The icon's own size, and the height of the slot every tab reserves for it. */
const ICON = 24;
/** The pill's height; `layout.navHeight` (68) is the pill plus its bottom gap, so it stays as is. */
const PILL = 64;

/**
 * A CUSTOM tab bar: a floating white pill with the focused tab drawn as a
 * raised tile that pops above it. This is lesson 26's SHAPE kept on purpose
 * (the user preferred it to the spec's flat full-width bar) in Fresh Light's
 * COLOURS: a white pill with the card shadow, a mint tile with an emerald
 * icon, muted icons for the rest. A 3px white ring around the tile separates
 * it from the page where it overhangs the pill.
 *
 * Every tab has a LABEL under its icon (release audit, the first-time-user
 * list: "Insights vs Settings is a guess" with icons alone). Each tab is a
 * column of two fixed parts, a 24px icon slot and the label, so the labels sit
 * on one line across the pill. The active tile is centred in its slot and
 * translated up by POP, which is what makes it "raised": the layout never
 * moves, only the paint, so the label under it stays put. The pill height is
 * unchanged at 64 (slot 24 + gap 3 + label 13 = 40 fits with room).
 *
 * The pill is OPAQUE (lesson 28). Lesson 27 tried a translucent "liquid glass" fill; on a
 * real phone the Android elevation shadow showed through it as a pale band across the
 * middle, so the fill is plain white. Translucent background + elevation: avoid.
 * (A lit top-edge line was removed: it read as a pale patch between the icons.) It is FAKED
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
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const icon = TAB_ICONS[route.name as keyof AppTabsParamList];
          // AppTabs names each tab (Home, Expenses, Insights, Settings); the route name is the fallback.
          const label = options.title ?? route.name;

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
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
            >
              <View style={styles.slot}>
                {focused ? (
                  <View style={styles.tile}>
                    <Ionicons name={icon} size={ICON} color={colors.primaryLight} />
                  </View>
                ) : (
                  <Ionicons name={icon} size={ICON} color={colors.textMuted} />
                )}
              </View>
              {/* 1.2: a tab label has nowhere to grow; at 200% font size it would wrap under its neighbour. */}
              <Text
                style={[styles.label, focused && styles.labelFocused]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {label}
              </Text>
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
    height: PILL,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.control,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', height: '100%', gap: 3 },
  // The same box on every tab, so the labels under a 24px icon and under a 50px tile line up.
  slot: { height: ICON, alignItems: 'center', justifyContent: 'center' },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: Math.round(TILE * 0.32),
    backgroundColor: colors.primarySoft,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ translateY: -POP }],
    ...shadow.control,
  },
  // 10.5/700: smaller than the type scale's smallest step (axis, 11), on purpose: a caption, not a line to read.
  label: { fontSize: 10.5, lineHeight: 13, fontWeight: '700', color: colors.textMuted },
  labelFocused: { color: colors.primaryLight },
});
