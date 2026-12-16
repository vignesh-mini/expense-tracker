# 27 · Fresh Light: a full redesign from a spec

Files covered: `src/theme/index.ts` (new values, `tints`, `chart`, `layout`, `type`), `src/components/Gradient.tsx`, `Button.tsx`, `Card.tsx`, `Segmented.tsx`, `IconTile.tsx`, `TextField.tsx`, `Skeleton.tsx`, `charts/BarChart.tsx`, `charts/ProgressRing.tsx`, `charts/scale.ts`, `navigation/FloatingTabBar.tsx`, `features/home/screens/HomeScreen.tsx`, `features/dashboard/*` (now titled Insights), `features/expenses/categories.ts`, `expenses/cashFlow.ts` (`toFlowBar`), `utils/format.ts` (`formatDateShort`, `formatSignedCurrency`), the auth backdrop, Settings

## What this lesson changes

The whole app moves from the dark navy theme (lessons 12 and 26) to **Fresh Light**, a written design spec (15 Dec 2026): a pale green-grey page, white cards, one deep-green hero colour, and four tint pairs that carry meaning. Home and Insights were rebuilt to the spec's exact layouts; every other screen changed by inheriting the new tokens and components.

Lesson 26 said "change the design system, not the screens". This lesson is the stress test of that rule: a light-to-dark-sized change, and most screens did not need a single edit.

## Semantic names paid off

The dark theme had `colors.textMuted`, `colors.surface`, `colors.onPrimaryMuted`. None of those say "grey" or "navy", so they could keep their names and take new values:

| Token          | Dark (26) | Fresh Light (27)               |
| -------------- | --------- | ------------------------------ |
| `background`   | `#222834` | `#F2F5F0`                      |
| `surface`      | `#242C3B` | `#FFFFFF`                      |
| `text`         | `#F5F7FB` | `#12261E` (ink)                |
| `primaryLight` | `#7FD0F5` | `#0B7A55` (spec "primaryText") |

One name moved in the _opposite_ direction, which is worth noticing: `primaryLight` meant "accent text that reads on the background". On navy it had to be lighter than the accent; on white it has to be darker. The meaning held, so the name held.

## Tint pairs

Spec 4.3 gives every meaning a **pair**: a pale fill for a tile and a dark text colour of the same hue for its label and icon.

| Tint     | Means                      | Fill / text           |
| -------- | -------------------------- | --------------------- |
| mint     | money in, kept, active nav | `#D9F2E5` / `#1D5A41` |
| peach    | spent                      | `#FBE3DC` / `#8A2F1F` |
| lavender | saved, averages            | `#E4E6FA` / `#3A3F8F` |
| sand     | set aside                  | `#FAEFCF` / `#7A5410` |

They live in `tints` in the theme. Built-in categories now take their colours from a pair through `tinted('Food & drinks', 'restaurant-outline', 'sand')`, so the icon and its chip can never drift apart. Custom categories only have one colour, so `categoryFill(meta)` falls back to that colour at 12%.

## The gradient component without gradients

Fresh Light has **no** gradients. `Gradient.tsx` kept its name and its `tone` prop, and its body became a plain `View` with one background colour from `gradients[tone]`. Thirty call sites, zero edits. When a component is the only door to a feature, you can replace the feature behind the door.

## Numbers that follow the spec, in pure functions

Three spec rules became small, tested functions instead of screen code:

- `toFlowBar(flow)` (spec 10.2): Spent and Set aside are rounded percentages of income, Left takes the rest, so the bar always adds to exactly 100. December 2026 gives 34 / 18 / 48.
- `formatSignedCurrency(amount, 'out')` (spec 10.3): `−₹140.00` with a true minus sign (U+2212), so amounts line up and screen readers say "minus".
- `barHeight` and `isDayTick` (spec 8.12): value ÷ highest × 110px with a 6px minimum, labels on day 1 and every fifth day.

The goal percentage now rounds **down** (`Math.floor` in `goals/math.ts`): 99.6% must not read as 100% before the goal is reached.

## Home and Insights

Home (spec 9.1) is header → balance card → four tint tiles → quick actions → the first goal as a ring → the latest three transactions. Budget alerts and upcoming dues still appear, but only when they have something to say. Insights (spec 9.2) is the old Dashboard route with its own title row: Month | Year, a month switcher whose next arrow is disabled on the current month, the cash-flow card, two stat tiles, the new spending-by-day chart and the Reports button. The chart shows only the days that have happened, so on 15 December it has 15 bars, as in the spec's frame.

## Four things that broke, and why

- **White text on the page.** Selected tile labels in the forms were `colors.white`, which only worked because the page was navy. Any style that hard-codes white must sit on a surface that is guaranteed dark (the hero, a selected chip).
- **Art made for a dark ground.** The wordmark has white "Kanaku" letters. It now sits only on the hero-green auth panel. (Settings first got a green footer tile for it; that was later replaced by one quiet text line and a compact centred Sign out pill, with a confirm.)

- **Every pushed screen went see-through.** `Screen` wraps itself in `<Gradient tone="page" style={styles.fill}>`, and `styles.fill` says `backgroundColor: 'transparent'`. The old LinearGradient ignored `backgroundColor`, so that never mattered. The new View-based Gradient put its fill FIRST and the caller's style after it, so "transparent" won: Add income showed Insights through the form. The fill now goes last. When you swap an implementation, the props the old one ignored become live.
- **A style that silently overrode another.** The checkbox drew its checked state as `<Gradient style={styles.box}>`. When `styles.box` gained a white `backgroundColor`, it was applied AFTER the gradient's fill and won: the box toggled, but the tick was white on white, so "Remember me" looked broken. The fix gives the checked look its own style placed last (`[styles.circle, checked && styles.circleChecked]`). The checkbox is also round now.

Forgot password now asks first (`dialog.confirm`, Yes / No) and only then sends the Firebase reset email: an email to the user is an outward action a stray tap should not trigger.

## The space under the auth card

The pager dots under the login card promised swipeable pages that did not exist, so they are gone. `AuthFooter` fills the space with three small pills on one line (Track, Goals, Share, in the same tint pairs Home uses for those ideas) and one quiet privacy line. The screen's content `View` has `flexGrow: 1`, and the footer grows into the leftover space with `justifyContent: 'flex-end'`, so the pills and the privacy line sit together at the foot of a tall screen; on a small one they follow the card and the page scrolls.

The header lost its logo tile too: the logo already spells "Kanaku Vazhaku", so the screen said the name twice in a row. The wordmark alone (on the green panel) is the brand, the panel shrank from 360 to 270px, and the form moved up by about 100px. The short accent bar under the card's subtitle went as well: one accent per area, and the Sign in button is that accent.

## The Expenses list, drawn to the spec's row recipe

Spec section 13 asks for the 8.6 rows on the list. Each day (or category) is now ONE white card: the group header is its top, every transaction is a white slice with a divider above it, and the last slice rounds the bottom. `SectionList` has no "card around a section", so `renderItem` reads its `index` and `section` to know which slice closes the card. The card has no shadow, because a shadow per slice would draw seams between them. Under a day heading the row caption drops its date (it would only repeat the heading); the Categories view keeps it. The screen draws its own 26/800 title like Insights, and the hero's crowded "spent · in · saved · set aside" line became one short line, since Home's tiles already show the full breakdown.

The category screen (a "By category" row on Insights) uses the same day cards. Its row caption drops both the category (the screen is the category) and the date (the heading is the date) and names the account instead, so `ExpenseItem` now builds its caption from parts that a screen can switch off (`showCategory`, `showDate`).

One deliberate change to the spec's numbers: `IconTile` draws its icon at 19px, not 17. The spec's icons have a 1.8px stroke; Ionicons' outline stroke is thinner, and at 17px the glyphs read faint on device.

A sweep for the dark theme's leftovers found two patterns across many screens. Small UPPERCASE labels with letter-spacing (13 files) became sentence case, as every label in the spec is. And icon chips without a tint (Accounts, Loans, Goals, Recurring, Reports, Budget) rendered as plain grey squares, so `IconTile` now washes its own `color` at 12% when no `tint` is passed: fixing the component fixed every caller, including future ones. The Budget screen's caps moved into one white card of rows with pale input fields.

## A Profile screen

Tapping your name on Home, or your card in Settings, opens `ProfileScreen` (`src/features/profile/`): avatar, name, email and "Member since", a field to rename yourself, four tint tiles (transactions, accounts, active goals, tracking since), and rows for the ledger, a password reset email and sign out, each confirmed first. Three things are worth noticing:

- The numbers come from a pure `summarizeProfile` (tested) wrapped in `selectProfileStats`. The screen counts nothing itself.
- Firebase's `updateProfile` changes the name but does NOT fire `onAuthStateChanged`, so the `updateDisplayName` thunk returns the new plain user and the slice stores it; otherwise the Home greeting would keep the old name until the next launch.
- "Member since" needs the account's creation time, so `AuthUser` gained `createdAt`. `metadata.creationTime` is a date string like "Mon, 15 Dec 2026 10:00:00 GMT"; `toAuthUser` converts it to ISO so it stays serializable and sorts and slices like every other date in the app.

### A profile picture without Firebase Storage

Tapping the avatar on Profile offers Choose from gallery, Take a photo and Remove photo. `profilePhoto.ts` (the only importer of `expo-image-picker` and `expo-image-manipulator`, both in Expo Go) lets the picker crop the photo square, then shrinks it to 256px and re-encodes it as JPEG with base64 output using SDK 58's contextual API: `ImageManipulator.manipulate(uri)`, `.resize(...)`, `await renderAsync()`, `await saveAsync({ base64: true })`.

The result, about 15-30 KB, is stored as a string in `users/{uid}/settings/profile`. Firebase Storage would be the textbook place for images, but it is another product to enable (new projects need the paid plan), and one small picture per user fits comfortably under Firestore's 1 MB document limit and is already covered by the `settings/{docId}` rule. Rule of thumb: small, few, per-user images may live in a document; anything bigger or numerous belongs in Storage.

The photo is a live document like everything else (lesson 23), subscribed with scope `'user'` because it is yours whichever household ledger you view. `ProfileAvatar` shows it as a `data:image/jpeg;base64,...` URI on Home, Settings and Profile, or the initial when there is none.

## Where the app departs from the spec on purpose

The spec draws a flat, full-width white tab bar with a mint pill behind the active icon. After trying it, the user preferred lesson 26's **floating pill** with the active tab as a raised tile popping above it, so `FloatingTabBar` keeps that shape and takes only Fresh Light's colours: a white pill with the card shadow, a mint tile with an emerald icon, and a 3px white ring that separates the tile from the page where it overhangs. A spec is a starting point, not a contract with the person who uses the app.

The pill then got a "liquid glass" finish: white at 85% (`colors.glassFill`), an emerald rim at 18% (`glassBorder`) so it stands out on the pale page, and a thin white highlight along the top edge. A first try lit the whole top half; on device its hard edge ran through the icons as a seam and the lower half looked grey, which is a good reminder to judge a visual effect on the screen, not in the code. It is faked with layered fills, not `expo-blur`: the bar sits in normal layout flow, so nothing ever scrolls behind it and a real blur would only blur a flat colour. Real glass would mean positioning the bar absolutely over the content and padding every screen's bottom to match.

Lesson 28 took the glass away again. The first build on a real phone (OnePlus, Android 16) showed the pill as a white band across its middle with tinted strips above and below: the translucent fill let the elevation shadow show through near the edges. The emulator never showed it. The pill is now opaque white with a 1px border, and the `glass*` tokens are gone. Two lessons in one: a translucent background plus Android elevation is a combination to avoid, and the emulator is not the last word on anything visual.

## Try it

1. Change `tints.mint.fill` and watch the In tile, the active tab pill, "Add income" and the Health chips change together.
2. Make `toFlowBar` return `null` for every input and check the empty grey bar and the "—" legend.
3. Add a new tint pair to the theme and give two categories to it.
