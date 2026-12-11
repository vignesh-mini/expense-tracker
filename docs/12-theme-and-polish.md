# 12 · Theme and polish

Files covered: `src/theme/index.ts`, `src/components/PrimaryGradient.tsx`, `src/components/Button.tsx`, `App.tsx`, `src/navigation/AppTabs.tsx`, `src/navigation/RootNavigator.tsx`, `app.json`

## What this lesson adds

The whole app moved from a white theme to a dark navy one with bright blue accents, gradient hero surfaces and glassy cards. The interesting part is how little code changed: one token file, the navigation theme, and about ten lines in screens that had quietly assumed a light background.

## Tokens are the switch

Lesson 01 centralised colours in `theme/index.ts` "for later". This is later. Every `backgroundColor: colors.surface` and `color: colors.textMuted` in the app picked up the new values with no edit.

Three naming rules made that possible, and are worth copying into any project:

1. **Semantic, not literal.** `surface`, `textMuted`, `border`. Never `gray100` or `blue600`. A literal name is a lie the moment the value changes.
2. **Say which surface the colour sits on.** The old `primarySoft` was used for two different jobs: a pale tint *behind* chips, and light-blue text *on* the blue summary card. In a dark theme those need different values, so the second job got its own token, `onPrimaryMuted`. Likewise `primaryDark` (text on a pale tint) split into `primaryLight` for text on dark tints and `primaryDark` for pressed states.
3. **Tints are translucent.** `primarySoft: '#3B82F629'` is the accent at 16% opacity (8-digit hex, the last two digits are alpha). It reads as a soft glow on dark and as a pale wash on light, so the same token would survive a future light theme.

Finding the places that needed a new token took one search per old token (`grep "colors.primarySoft"`). That search is only possible because nothing in the app hard-codes a hex value.

## React Navigation paints too

Headers, the tab bar and the background behind screen transitions are drawn by React Navigation, not by our components. It has its own theme object:

```ts
const navigationTheme: Theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.primary, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, notification: colors.danger },
};
<NavigationContainer theme={navigationTheme}>
```

Spreading `DarkTheme` keeps its fonts and only overrides colours. `AppTabs` and `RootNavigator` then set `headerStyle`, `tabBarStyle` and `contentStyle` / `sceneStyle` from the same tokens so the header blends into the page. Without the theme you get a white flash between screens, the classic sign of a half-finished dark mode.

Two more one-liners: `<StatusBar style="light" />` turns the clock and battery icons white, and `userInterfaceStyle: "dark"` plus `backgroundColor` in `app.json` tell the OS, so native dialogs (the date picker, alerts) and the root view match.

## Gradients with expo-linear-gradient

`expo-linear-gradient` is an Expo module bundled in Expo Go. It renders a native view that accepts every `View` prop, so it can replace a `<View>` wherever a flat colour was:

```tsx
<LinearGradient colors={['#5B9BFF', '#2563EB']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.summary}>
```

The app wraps it once as `PrimaryGradient` so the stops and direction live in `theme/index.ts` and screens never repeat them. It is used in exactly five places: the month summary card, the amount hero on the form, the primary button, the floating "+" button and the headline stat tile. Restraint is the point; a gradient on everything is wallpaper.

Clipping trick for the button and the FAB: the `Pressable` has `borderRadius` + `overflow: 'hidden'`, and the gradient fills it. Putting the radius on the gradient alone leaves square corners on the touch feedback.

## Glass and glow

Two cheap effects do most of the "rich" look:

- **Glassy controls on the gradient**: the ‹ › arrows on the summary card are `backgroundColor: '#FFFFFF33'`, white at 20%. On a gradient that reads as frosted glass without any blur library.
- **A coloured shadow** under floating elements: `shadow.glow` in the theme uses the accent colour as `shadowColor` (iOS) with `elevation` (Android, which ignores the colour but still lifts the element).

## What to re-check after a theme change

- **Anything drawn by hand.** The chart tooltip was `colors.text` on `colors.white`; both are now near-white, so the tooltip text became `colors.background`. SVG does not inherit text colours from the theme the way `<Text>` does.
- **Status colours** were brightened (`#F87171` instead of `#DC2626`) because dark red on dark navy fails contrast. Semantic meaning unchanged.
- **Category colours** stayed. Re-run against the dark surface, the colour-blindness separation and the 3:1 contrast checks both pass; three hues (amber, green, orange) sit slightly above the validator's uniform-lightness band, which is a style note, not a readability problem, so they were left alone.
- **Native inputs**: `placeholderTextColor` does not follow the theme automatically; every `TextInput` sets it.

## Matching the Figma file exactly

The second pass replaced the guessed palette with the five swatches from the Figma file and borrowed two of its components.

| Figma swatch | Token | Used for |
|---|---|---|
| `222834` | `background` | the page |
| `242C3B` | `surface` | cards, inputs, the tab bar pill |
| `353F54` | `surfaceElevated` | raised icon tiles, pressed rows |
| `37B6E9` | `primary`, gradient start | accent text, active segment, links |
| `4B4CED` | `primaryDark`, gradient end | pressed states |

Two derived values were added because the file has no text or hairline colours: `border` sits between the two surface greys, and `edgeHighlight` is one step lighter than a tile so its top edge looks lit.

**IconTile** (`src/components/IconTile.tsx`) is the rounded-square icon from the design: a raised dark square at rest (lit edge plus a short drop shadow stand in for the blurred neumorphic look, which React Native cannot draw without a blur library) and the cyan-to-indigo gradient with a glow when active. It replaced every ad-hoc icon circle: category picker, list rows, settings rows, the budget form, the auth badge. One component means one icon language.

**FloatingTabBar** (`src/navigation/FloatingTabBar.tsx`) replaces the stock tab bar through the `tabBar` prop. React Navigation passes `state`, `descriptors` and `navigation`; the component draws a floating pill and pops the focused tab out as a gradient tile with `translateY`. It emits `tabPress` before navigating so screens keep the ability to veto a tab change. Because the bar sits in normal layout flow rather than `position: absolute`, the navigator still keeps screen content above it; the pop-out lives in the wrapper's top padding.

## Self-test

1. Change `colors.background` to white and nothing else. List what breaks and why each item is a sign of a missing token.
2. Why does `onPrimaryMuted` exist when `primarySoft` already looks "light blue"?
3. Remove `theme={navigationTheme}` from the container. What flashes white, and when?
4. The reference design used a geometric font. Which Expo module would you use, where would you load it, and what does the app show while it loads?
