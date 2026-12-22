import type { en } from './en';

/** The languages the app speaks (lesson 35). Adding one = a new dictionary + an entry here. */
export const LANGUAGES = ['en', 'ta'] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * The SHAPE of every dictionary is the English one. `ta.ts` is typed as
 * `Strings`, so a missing or misspelt key in Tamil is a compile error, not a
 * blank label found by a user. Entries are strings, or functions for text
 * with numbers in it (`items(3)`), which keeps plurals and word order inside
 * each language instead of gluing fragments together in components.
 */
export type Strings = typeof en;
