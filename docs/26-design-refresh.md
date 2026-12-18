# 26 · Design refresh: gradients by name, one page, better buttons

Files covered: `src/theme/index.ts` (new tones, sheen colours, `radius.card`, `typography.display`), `src/components/Gradient.tsx`, `Button.tsx`, `Card.tsx`, `Segmented.tsx`, `TextField.tsx`, `IconTile.tsx`, `Screen.tsx`, `App.tsx`, `RootNavigator.tsx`, `FloatingTabBar.tsx`, the Home hero, the Settings screen

## What this lesson changes

No new feature. Every screen looks richer, and the way that happened is the lesson: the changes were made in the **design system**, not in the screens. Twelve files changed; the twenty screens that use them changed by inheritance.

## Gradients by name

Lesson 12 allowed exactly one gradient, through `PrimaryGradient`. That rule kept the app coherent, and it still holds in spirit: screens never spell out colour stops. What changed is the vocabulary. The theme now holds a small set of **tones**:

| Tone | Used for |
| --- | --- |
| `primary` | buttons, the active tab tile, selected segments (the original) |
| `hero` | the one big card on Home: a third, deeper stop so a large surface does not look flat |
| `success` / `warning` / `danger` | dots and accents that tie a card to a meaning |
| `surface` | every card: lit top-left, surface bottom-right, the "sheen" |
| `page` | the background of the whole app, top to bottom |

`<Gradient tone="surface">` is the only way to use them; `PrimaryGradient` became a one-line alias so nothing had to change at its call sites.

## One page, not forty backgrounds

The page gradient is drawn **once**, in `App.tsx`, behind the navigator. For it to show, three things that used to paint `colors.background` are now transparent: the navigation theme's `background`, the stack's `contentStyle`, and `Screen`'s root. The stack header keeps a solid colour equal to the gradient's top stop, so it blends. The floating tab bar's wrapper is transparent too, which is why the pill now seems to float over the darker bottom of the page.

A subtle thing worth knowing: a transparent screen background means a screen with less than a page of content shows the gradient through its empty space, which is exactly the point, and also means any screen that painted its own full-size background would hide it. None did, because lesson 12 kept backgrounds in `Screen`.

## Surfaces have a sheen

`Card` and the resting `IconTile` are no longer flat rectangles. Both use the `surface` tone (two stops a few shades apart) under a hairline `edgeHighlight` border, which reads as a panel lit from the top-left. Cards grew to `radius.card` (20), and their header action became a small accent pill instead of a bare link.

## Buttons that respond

- Primary buttons carry `shadow.glow` while enabled; disabled ones drop it, so a greyed button looks grey and not haunted.
- Pressing shrinks the button to 98% and dims it slightly, through the `Pressable` style function, with no state.
- `size="sm"` for inline actions inside cards.
- Ghost buttons are glass (`whiteFaint`) rather than a solid raised surface.

Segmented controls and text fields follow the same idea: the selected segment is the accent gradient with a glow; a focused field lights its border, its label and its left icon in the accent, and glows.

## Try it

1. Open any form: tap a field, watch the border and label light up; tap Save, feel the press.
2. Scroll Home to the bottom: the page is darker there than at the top, and the tab bar floats on it.
3. Settings: the sections are cards with the sheen; fold one.

## Exercises

- A **light theme**: the tokens are all in one file. Add a second `colors` object, a `useTheme()` hook, and switch `StyleSheet.create` calls to a `makeStyles(colors)` helper, one component at a time.
- Haptics on primary buttons with `expo-haptics` (`impactAsync(ImpactFeedbackStyle.Light)` in `onPress`), gated by a setting.
- A `tone` on `Card` is already there: use it on Home so the Loans card is warning and the Savings card is success.

## A pitfall found on the device: Android, focus and elevation

The first version of the focused-field glow applied `shadow.glow` to the field's wrapper the moment the input focused. On iOS that is fine. On Android, `shadow.glow` includes `elevation`, and adding elevation to a view group while its child `EditText` is taking focus makes the native view get rebuilt; the input loses focus before the keyboard opens, so nothing can be typed. Reproduced with `adb shell input tap` and `dumpsys input_method` (`mInputShown=false`), confirmed by removing the shadow.

The rule that came out of it: **never change shadow or elevation props on an ancestor of a focused input in response to focus**. Borders and colours are safe. The glow is now `Platform.select({ ios: shadow.glow, default: {} })`, and the Android ring is the accent border alone.

## A second pitfall from the same session: the keyboard "flicker" on Android

Tapping a field made the whole form jump by about 600px and settle too high. Burst screenshots and `adb shell uiautomator dump` told the story: on Android with SDK 58 the window **already resizes** for the keyboard (the ScrollView's bottom lands exactly on the keyboard's top with no help from us). `KeyboardAvoidingView behavior="padding"` then added the keyboard's height again, using a frame it had measured before the resize, so for one frame the viewport was shrunk twice; Android's native `ScrollView` scrolled the focused field into that tiny viewport, and when the padding corrected itself to zero the scroll offset stayed.

Fix: `behavior={Platform.OS === 'ios' ? 'padding' : undefined}`. On Android the component is now a plain `View`, the window does the work, and the one `onLayout` reveal only runs when the field is still hidden. Lesson 12's "the keyboard must never hide the input" note described an earlier SDK; the device is the authority, so measure before adding keyboard workarounds.

## Round two: the pieces inside the cards

The same idea applied one level down, still without touching a screen's layout:

- `IconTile` gained a `tint` prop: a translucent wash of one colour behind the icon. Transaction rows pass their category colour at 16% alpha, so a list scans by colour before by text; Home's quick actions use the accent tint.
- `ExpenseItem` is a sheened surface with an edge highlight and a press shrink, like a button.
- `StatTile`, `EmptyState`, the dialog card and the collapsed day headers took the sheen and the `edgeHighlight` border.
- Selected chips in the account and goal pickers, and the checkbox tick, are the accent gradient.

Count what changed: six components, zero screens. That is the whole argument for a design system in a small app.

## Round three: screen-level touches, from screenshots

With the system in place, the per-screen changes were small and all about meaning:

- Home's quick actions are colour-coded like the rows they create: red out, green in, blue across, amber paste.
- The transaction list's kind filter uses the same gradient chip as everywhere else; the add button has the glow.
- Notification rows carry their tone (info / success / warning / danger) as the icon's wash.
- The Dashboard's "Reports & export" is a small secondary button at the right instead of a full-width bar.
- The amount card on the transaction form has the hero's decorative circle; the category grid sits on a sheened panel with every tile washed in its own colour, and the Today / Yesterday chips are gradient when selected.

Rule of thumb from the three rounds: change tokens first, components second, screens last, and only with a screenshot in front of you.

## Round four: the transaction form, from a reference mock

The user brought a mock of a "premium finance" Add Expense screen. Matching it meant four reusable pieces and one screen:

- `FieldLabel`: the caption above a field, now with a small accent icon and an optional right-hand link. `TextField`, `DateField`, the pickers and the category grid all use it, so every form gained the icons at once.
- `Segmented` options can carry an `icon` (Expense / Income / Transfer).
- `Button` has `iconPosition="left"` for "+ Add expense".
- `TextField` has `showCount` ("0/200") for the note.
- `CategoryGrid` tiles became small cards: a colour wash behind the icon, the label inside, a 2px gradient frame and a check badge on the selected one, and "View all" after the first two rows.
- The amount hero is left-aligned with a big translucent wallet at the right.

The mock's "View all" is the one behaviour, not just a look, that was added: the selected tile is never hidden behind it.

## Round five: skeletons instead of flashes

Every data screen used to render its real layout with zeros and "nothing yet" for the half second before the first snapshot. Now each one draws its own shape in grey (`src/components/Skeleton.tsx`: `SkeletonHero`, `SkeletonCard`, `SkeletonRows`, `SkeletonDashboard`, `SkeletonForm`), pulsing softly, until the slice is `cached` or `succeeded`. The rule "is this screen still waiting for its first data" lives in `src/app/loadingSelectors.ts`, one line per slice, so screens never retype the status check.

Why a skeleton and not a spinner: a spinner says "wait", a skeleton says "here is where it will be". Nothing jumps when the data lands, and a cached ledger (lesson 23) never shows one at all, because `cached` is not waiting.

## A third pitfall: a transparent screen is a see-through screen

The first page-gradient design made every screen transparent and painted the gradient once at the root. On Android the native stack keeps the previous screen mounted underneath a pushed one, so the transaction form showed the list through itself. The fix is to paint the page gradient inside `Screen` as well, which makes each screen opaque; the root gradient stays only as the backdrop under the floating tab bar. A screen must own its own background.

## Round six: the typeface

The last thing between the app and the reference mocks was the font. Manrope (via `@expo-google-fonts/manrope`, loaded at runtime with `useFonts`, which works in Expo Go) is declared as **one family with five faces** in `App.tsx`, the SDK 58 form of `useFonts`. That detail is what made the change cheap: React Native picks the face from `fontWeight`, so none of the 128 `fontWeight` entries in the stylesheets had to change.

React Native has no supported default font on the new architecture, so the switch is the import: `src/components/Text.tsx` and `TextInput.tsx` wrap the primitives and apply `fontFamily: 'Manrope'` first, every file imports them instead of the ones from 'react-native', and an ESLint `no-restricted-imports` rule keeps it that way. The native splash stays up until the faces are loaded (`expo-splash-screen`), so no screen ever paints in the system font. Colours did not change; sizes nudged up one step for titles.

## Follow-up: the keyboard hid the field in the installed APK

Lesson 26 measured "the window already resizes" in Expo Go. An installed, edge-to-edge APK on Android 15+ does not resize the window, so the keyboard covered the focused field again. `Screen` now measures instead of assuming: on `keyboardDidShow` it compares the bottom of its body (`measureInWindow`) with `endCoordinates.screenY` and pads the body by the covered amount. If the window did resize the overlap is 0 and nothing is added, so the old double-shrink flicker cannot return. The padding shrinks the ScrollView, its single `onLayout` reveal then lifts the focused field above the keyboard.
