import { Platform } from 'react-native';

/**
 * Design tokens.
 *
 * Why a theme file?  Hard-coding "#2563EB" in 20 components means 20 edits when
 * the brand colour changes. Centralising tokens is the first step toward
 * consistent UI. Lesson 12 proved it once (light -> dark -> Figma navy); lesson
 * 27 proved it again: the whole app went from the dark navy theme to the
 * "Fresh Light" spec by editing this file plus the few screens that were
 * rebuilt to the spec's layouts (Home, Insights, the tab bar).
 *
 * Palette source: "Budget app UI specification (Fresh Light)", 15 Dec 2026.
 * A pale green-grey page (#F2F5F0), white cards, one deep-green hero colour
 * (#0F3D2E) and four TINT PAIRS (a pale fill + a dark text colour of the same
 * hue) that carry meaning: mint = money in / kept, peach = spent, lavender =
 * saved, sand = set aside.
 *
 * Names are SEMANTIC ("surface", "textMuted", "onPrimaryMuted"), never literal
 * ("gray800"). That is why the switch was cheap: a screen that asked for "muted
 * text on a primary surface" in the dark theme still gets the right value now.
 *
 * Translucent tints use 8-digit hex: "#FFFFFF24" is white at 14% opacity.
 *
 * `as const` makes every value a literal type ("#0B8A5F" instead of string),
 * which lets TypeScript catch typos like colors.primaryy at compile time.
 */
export const colors = {
  /** spec "bg": the page */
  background: '#F2F5F0',
  /** spec "card": cards, inputs, the tab bar */
  surface: '#FFFFFF',
  /** a resting icon chip, a pressed row, a selected-but-quiet state */
  surfaceElevated: '#EEF3EF',
  /** spec "navBorder": nav bar top edge, input borders, ring and chart tracks */
  border: '#E3EAE5',
  /** spec "divider": lines between list rows and quiet outlines */
  edgeHighlight: '#EAEFEB',
  /** spec "divider" under its own name, for row separators */
  divider: '#EAEFEB',
  /** a pressed white row (spec 8.6) */
  pressed: '#F7F9F6',

  /** spec "ink": primary text and icons */
  text: '#12261E',
  /** spec "muted": captions, inactive icons */
  textMuted: '#5B6B63',

  /** spec "primary" (emerald): goal ring, "Left" segment, income icon */
  primary: '#0B8A5F',
  /** spec "hero": the balance card, the selected segment, the primary button */
  primaryDark: '#0F3D2E',
  /**
   * spec "primaryText": links, the active nav icon, accent text on white.
   * (The name survives from the dark theme, where accent text had to be LIGHTER
   * than the accent; on white it has to be darker. Semantic name, new value.)
   */
  primaryLight: '#0B7A55',
  /** the mint fill: active nav pill, "Add income", selected chips */
  primarySoft: '#D9F2E5',
  /** the mint fill one step darker, for a pressed mint button */
  primarySoftPressed: '#C7EBD8',
  /** spec "heroMuted": small text on the hero surface */
  onPrimaryMuted: '#B8DCCB',

  /** spec "Spent / expense" */
  danger: '#C2412D',
  /** the peach fill */
  dangerSoft: '#FBE3DC',
  /** the peach fill one step darker, for a pressed peach button */
  dangerSoftPressed: '#F7D3C8',
  /** spec "Income / kept" */
  success: '#0B8A5F',
  /** the mint fill */
  successSoft: '#D9F2E5',
  /** the sand TEXT colour: readable on white, unlike the set-aside amber */
  warning: '#7A5410',
  /** the sand fill */
  warningSoft: '#FAEFCF',
  white: '#FFFFFF',
  /** spec "heroChip": the chip on the hero card (white at 14%) */
  whiteSoft: '#FFFFFF24',
  /** spec "heroRing": the decorative rings on the hero card (white at 6%) */
  whiteFaint: '#FFFFFF0F',
  /** kept for older callers; the light theme has no "deep" page colour */
  backgroundDeep: '#F2F5F0',
  /** a card's fill (the dark theme's sheen is gone: cards are flat white) */
  surfaceSheen: '#FFFFFF',
  /** the dimmed page behind a dialog: ink at 50% */
  scrim: '#12261E80',

  /* ----- Fresh Light names with no dark-theme ancestor ----- */
  /** spec "hero", by its own name */
  hero: '#0F3D2E',
  /** spec 8.13: the hero button while pressed */
  heroPressed: '#15503D',
  /** spec 4.4: the "Set aside" bar segment and legend dot (graphics only, not text) */
  setAside: '#D9A92E',
  /** spec 4.4: the transfer icon */
  transfer: '#3A3F8F',
} as const;

/**
 * The tint pairs (spec 4.3). A pale FILL for a tile or chip and a dark TEXT
 * colour of the same hue for its label and icon; amounts on a tint stay ink.
 * The first four are the spec's; neutral is its "Other" chip; sky, rose and
 * teal extend the same recipe so 14 categories do not all share four hues.
 */
export const tints = {
  mint: { fill: '#D9F2E5', text: '#1D5A41' },
  peach: { fill: '#FBE3DC', text: '#8A2F1F' },
  lavender: { fill: '#E4E6FA', text: '#3A3F8F' },
  sand: { fill: '#FAEFCF', text: '#7A5410' },
  neutral: { fill: '#EAEFEB', text: '#5B6B63' },
  sky: { fill: '#DCEEFB', text: '#1F5C8A' },
  rose: { fill: '#FADDE8', text: '#8A1F4E' },
  teal: { fill: '#D5F0EE', text: '#145E5A' },
} as const;

export type TintName = keyof typeof tints;

/** Chart colours (spec 4.5). */
export const chart = {
  bar: '#A8D8C1',
  peak: '#C2412D',
  avgLine: '#9DB0A6',
  track: '#E3EAE5',
  /** lesson 45: the net worth line (primary) and the dot on the tapped month */
  line: '#0B8A5F',
} as const;

/**
 * Surface FILLS by tone, read by src/components/Gradient.tsx. The dark theme
 * stored two or three gradient stops per tone; Fresh Light uses no gradients
 * at all (spec 12.1), so each tone is one flat colour now. Screens still say
 * <Gradient tone="hero">, which is why none of them had to change.
 */
export const gradients = {
  /** primary buttons, the selected segment, active tiles: the hero green */
  primary: '#0F3D2E',
  /** the balance card */
  hero: '#0F3D2E',
  success: '#0B8A5F',
  warning: '#D9A92E',
  danger: '#C2412D',
  /** a card */
  surface: '#FFFFFF',
  /** the page */
  page: '#F2F5F0',
} as const;

/**
 * Elevation (spec 6.4): exactly two soft shadows, no glows. iOS reads
 * shadow*, Android reads elevation. The dark theme's three names stay as
 * aliases, so existing callers land on the nearest Fresh Light level.
 */
const cardShadow = {
  shadowColor: '#12261E',
  shadowOpacity: 0.06,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const;

const controlShadow = {
  shadowColor: '#12261E',
  shadowOpacity: 0.08,
  shadowRadius: 3,
  shadowOffset: { width: 0, height: 1 },
  elevation: 2,
} as const;

export const shadow = {
  /** white cards, quick-action buttons */
  card: cardShadow,
  /** round controls: bell, month arrows, segmented control */
  control: controlShadow,
  /** was a blue halo; the spec forbids glows, so it is the card shadow */
  glow: cardShadow,
  /** was the raised dark tile; now a control */
  raised: controlShadow,
  /** was the floating card */
  soft: cardShadow,
} as const;

/** The spec's spacing scale (6.2) is 4..26; the old five names stay for existing screens. */
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/** Spec 6.1: screen padding, block gap, grid gap and the bottom nav. */
export const layout = { screenX: 18, screenTop: 26, block: 14, grid: 8, navHeight: 68 } as const;

/** Spec 6.3 corner radii, plus the old names for existing screens. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  card: 22,
  xl: 24,
  full: 999,
  /** the balance card */
  hero: 26,
  /** large white cards (Insights summary, chart) */
  cardL: 24,
  /** Insights stat tiles, the primary button */
  tileL: 20,
  /** Home tiles, quick actions */
  tile: 18,
  /** the active nav pill */
  nav: 16,
  /** a 34px category chip */
  chip: 11,
} as const;

/**
 * The typeface (lesson 26, fonts): Manrope, loaded in App.tsx as one family with
 * five faces, so `fontWeight` keeps selecting the face. Every Text and TextInput
 * goes through src/components/Text.tsx and TextInput.tsx, which apply it.
 */
export const fonts = {
  family: 'Manrope',
  /** code and pasted text: 'monospace' is an Android family, not an iOS one (lesson 32) */
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }) as string,
} as const;

export const typography = {
  /** the one big number on a hero card */
  display: 36,
  title: 26,
  heading: 20,
  body: 15,
  small: 13,
} as const;

/**
 * The spec's type scale (5.1) as ready-made styles. Spread one into a
 * stylesheet and add only the colour: `{ ...type.cardTitle, color: colors.text }`.
 * Amounts use tabular figures so columns of numbers line up (spec 5.2).
 */
const tabular = { fontVariant: ['tabular-nums'] as 'tabular-nums'[] };

export const type = {
  screenTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  balance: { fontSize: 36, fontWeight: '800', letterSpacing: -1, ...tabular },
  amountXL: { fontSize: 28, fontWeight: '800', letterSpacing: -0.7, ...tabular },
  statLarge: { fontSize: 21, fontWeight: '800', ...tabular },
  name: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  stat: { fontSize: 17, fontWeight: '800', ...tabular },
  monthTitle: { fontSize: 17, fontWeight: '800' },
  legendAmount: { fontSize: 15, fontWeight: '800', ...tabular },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  button: { fontSize: 14.5, fontWeight: '800' },
  listTitle: { fontSize: 14, fontWeight: '700' },
  listAmount: { fontSize: 14, fontWeight: '800', ...tabular },
  link: { fontSize: 13, fontWeight: '700' },
  greeting: { fontSize: 12.5, fontWeight: '600' },
  chip: { fontSize: 12.5, fontWeight: '700' },
  caption: { fontSize: 12.5, fontWeight: '400', lineHeight: 17.5 },
  label: { fontSize: 12, fontWeight: '700' },
  rowCaption: { fontSize: 11.5, fontWeight: '400' },
  // Lesson 32: the two steps the dialog and the empty state used to re-type by hand.
  dialogTitle: { fontSize: 18, fontWeight: '800' },
  emptyTitle: { fontSize: 17, fontWeight: '800' },
  emptyBody: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  axis: { fontSize: 11, fontWeight: '600' },
} as const;
