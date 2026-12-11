/**
 * Design tokens.
 *
 * Why a theme file?  Hard-coding "#2563EB" in 20 components means 20 edits when
 * the brand colour changes. Centralising tokens is the first step toward
 * consistent UI, and later toward dark mode (swap the object, not the screens).
 *
 * `as const` makes every value a literal type ("#2563EB" instead of string),
 * which lets TypeScript catch typos like colors.primaryy at compile time.
 */
export const colors = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primarySoft: '#DBEAFE',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#E2E8F0',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  white: '#FFFFFF',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, full: 999 } as const;

export const typography = {
  title: 28,
  heading: 20,
  body: 16,
  small: 13,
} as const;
