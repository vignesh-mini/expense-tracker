/**
 * Design tokens.
 *
 * Why a theme file?  Hard-coding "#2563EB" in 20 components means 20 edits when
 * the brand colour changes. Centralising tokens is the first step toward
 * consistent UI. Lesson 12 proved the point: the whole app went from light to
 * dark, and then to the exact Figma palette, by editing this file plus the
 * handful of places that assumed a light background.
 *
 * Palette source: the "Online Bike Shopping App" Figma community file, which
 * defines five swatches: 222834, 242C3B, 353F54 (three navy greys, dark to
 * light) and 37B6E9 -> 4B4CED (the cyan-to-indigo accent gradient).
 *
 * Names are SEMANTIC ("surface", "textMuted", "onPrimaryMuted"), never literal
 * ("gray800"). A screen asks for "muted text on a primary surface" and gets
 * the right value whatever the theme is.
 *
 * Translucent tints use 8-digit hex: "#37B6E929" is the accent at 16% opacity.
 * On a dark background a tint of the accent reads as a soft glow, which is how
 * chips, avatars and banners get colour without a solid fill.
 *
 * `as const` makes every value a literal type ("#37B6E9" instead of string),
 * which lets TypeScript catch typos like colors.primaryy at compile time.
 */
export const colors = {
  /** Figma 222834: the page */
  background: '#222834',
  /** Figma 242C3B: cards, inputs, the tab bar pill */
  surface: '#242C3B',
  /** Figma 353F54: raised icon tiles, pressed rows, selected segments */
  surfaceElevated: '#353F54',
  /** between surface and surfaceElevated: a hairline that separates without shouting */
  border: '#2E3849',
  /** the lit top edge of a raised tile */
  edgeHighlight: '#3F4A62',

  text: '#F5F7FB',
  textMuted: '#8A93A6',

  /** Figma 37B6E9: the accent, also the gradient's start */
  primary: '#37B6E9',
  /** Figma 4B4CED: the gradient's end, pressed states */
  primaryDark: '#4B4CED',
  /** text and icons in the accent colour on a dark surface */
  primaryLight: '#7FD0F5',
  /** translucent accent tint for chips and selected states */
  primarySoft: '#37B6E929',
  /** secondary text on a primary (gradient) surface */
  onPrimaryMuted: '#E3F5FF',

  danger: '#F87171',
  dangerSoft: '#F8717129',
  success: '#34D399',
  successSoft: '#34D39929',
  warning: '#FBBF24',
  warningSoft: '#FBBF2429',
  white: '#FFFFFF',
  /** translucent white for sheen, glass fills and decorative blobs on gradients */
  whiteSoft: '#FFFFFF1F',
  whiteFaint: '#FFFFFF0D',
  /** the bottom of the page gradient: a touch deeper than background */
  backgroundDeep: '#1B212E',
  /** the lit top-left of a card sheen, between surface and surfaceElevated */
  surfaceSheen: '#2B3447',
  /** the dimmed page behind a dialog: near-black navy at 80% */
  scrim: '#0F131CCC',
} as const;

/** Gradient stops for the "rich" surfaces: hero cards, primary buttons, active tiles. */
export const gradients = {
  primary: ['#37B6E9', '#4B4CED'] as const,
  /** the hero card: a third, deeper stop so big surfaces do not look flat */
  hero: ['#37B6E9', '#4B4CED', '#3B2FB8'] as const,
  success: ['#22C1A8', '#34D399'] as const,
  warning: ['#FBBF24', '#F97316'] as const,
  danger: ['#F87171', '#DC2626'] as const,
  /** a card: lit top-left, surface bottom-right (the "sheen") */
  surface: ['#2B3447', '#242C3B'] as const,
  /** the page itself, top to bottom; the stack header shares the top colour */
  page: ['#222834', '#1B212E'] as const,
} as const;

/**
 * Three shadows. iOS reads shadow*, Android reads elevation (and ignores the
 * colour), so the glow is subtler on Android. That is acceptable.
 */
export const shadow = {
  /** blue halo under gradient elements */
  glow: {
    shadowColor: '#37B6E9',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  /** the raised icon tile: a short dark drop */
  raised: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  /** cards floating slightly above the page */
  soft: {
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, card: 20, xl: 24, full: 999 } as const;

/**
 * The typeface (lesson 26, fonts): Manrope, loaded in App.tsx as one family with
 * five faces, so `fontWeight` keeps selecting the face. Every Text and TextInput
 * goes through src/components/Text.tsx and TextInput.tsx, which apply it.
 */
export const fonts = {
  family: 'Manrope',
} as const;

export const typography = {
  /** the one big number on a hero card */
  display: 36,
  title: 30,
  heading: 20,
  body: 16,
  small: 13,
} as const;
