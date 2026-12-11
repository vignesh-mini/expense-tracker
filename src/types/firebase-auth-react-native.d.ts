/**
 * TypeScript "module augmentation" for firebase/auth.
 *
 * Why this file exists:
 *   The `@firebase/auth` package ships several builds (browser, node,
 *   react-native, ...) selected through package.json "exports" conditions.
 *   Metro (the React Native bundler) picks the "react-native" build at
 *   runtime, and that build exports getReactNativePersistence().
 *
 *   TypeScript, however, matches the "types" condition first and therefore
 *   reads the browser typings, which do not mention that function. So the
 *   code RUNS correctly but does not COMPILE.
 *
 *   `declare module 'firebase/auth'` merges one extra declaration into the
 *   module's types. Nothing is emitted; this is purely a compile-time patch.
 *   Delete this file if a future firebase release fixes the typings.
 */
import type { Persistence, ReactNativeAsyncStorage } from 'firebase/auth';

declare module 'firebase/auth' {
  /** Session persistence backed by AsyncStorage (React Native build only). */
  function getReactNativePersistence(storage: ReactNativeAsyncStorage): Persistence;
}
