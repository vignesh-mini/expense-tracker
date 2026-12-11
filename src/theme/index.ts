/**
 * Design tokens.
 *
 * Why a theme file?  Hard-coding "#2563EB" in 20 components means 20 edits when
 * the brand colour changes. Centralising tokens is the first step toward
 * consistent UI. Lesson 12 proved the point: the whole app went from light to
 * dark by editing this file plus the handful of places that assumed a light
 * background.
 *
 * Names are SEMANTIC ("surface", "textMuted", "onPrimaryMuted"), never literal
 * ("gray800"). A screen asks for "muted text on a primary surface" and gets
 * the right value whatever the theme is.
 *
 * Translucent tints use 8-digit hex: "#3B82F629" is the blue at 16% opacity.
 * On a dark background a tint of the accent reads as a soft glow, which is how
 * chips, avatars and banners get colour without a solid fill.
 *
 * `as const` makes every value a literal type ("#3B82F6" instead of string),
 * which lets TypeScript catch typos like colors.primaryy at compile time.
 */
export const colors = {
  primary: '#3B82F6',
  primaryDark: '#1D4ED8',
  /** text and icons in the accent colour on a dark surface */
  primaryLight: '#93C5FD',
  /** translucent accent tint for chips, avatars and selected states */
  primarySoft: '#3B82F629',
  /** secondary text on a primary (blue) surface */
  onPrimaryMuted: '#DBEAFE',

  background: '#12151F',
  surface: '#1C2030',
  /** pressed rows, selected segments: one step lighter than surface */
  surfaceElevated: '#262B3D',
  border: '#2A3045',

  text: '#F1F4FA',
  textMuted: '#8C94A8',

  danger: '#F87171',
  dangerSoft: '#F8717129',
  success: '#34D399',
  successSoft: '#34D39929',
  warning: '#FBBF24',
  warningSoft: '#FBBF2429',
  white: '#FFFFFF',
} as const;

/** Gradient stops for the "rich" surfaces: hero cards, primary buttons, the FAB. */
export const gradients = {
  primary: ['#5B9BFF', '#2563EB'] as const,
} as const;

/** A blue glow under floating elements. iOS reads shadow*, Android reads elevation. */
export const shadow = {
  glow: {
    shadowColor: '#3B82F6',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 } as const;

export const typography = {
  title: 28,
  heading: 20,
  body: 16,
  small: 13,
} as const;
