/**
 * App root: nothing but PROVIDERS.
 *
 *   <Provider>             makes the Redux store reachable from every component
 *   <SafeAreaProvider>     measures notches / home indicators for <SafeAreaView>
 *   <DialogProvider>       hosts the app's one dialog (our replacement for Alert.alert)
 *   <ToastProvider>        hosts the one-line "that worked" toast (lesson 32)
 *   <AppLockGate>          covers everything with the lock screen when App lock asks (lesson 36)
 *   <NavigationContainer>  owns navigation state (one per app)
 *
 * Order matters in two places: RootNavigator uses Redux hooks, so it must be
 * inside <Provider>; screens and hooks call useDialog(), so the navigator must
 * be inside <DialogProvider>.
 */
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { DefaultTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from '@/app/store';
import { DialogProvider } from '@/components/dialog';
import { ToastProvider } from '@/components/toast';
import { applyLanguage, loadLanguage } from '@/i18n';
import { Gradient } from '@/components/Gradient';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SetupRequiredScreen } from '@/components/SetupRequiredScreen';
import { appLockLoaded } from '@/features/appLock/appLockSlice';
import { loadAppLock } from '@/features/appLock/appLockService';
import { AppLockGate } from '@/features/appLock/components/AppLockGate';
import { RootNavigator } from '@/navigation/RootNavigator';
import { isFirebaseConfigured } from '@/services/firebase';
import { colors, fonts } from '@/theme';

// Keep the native splash up until the typeface is ready, so no screen ever paints in the system font.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * One family, five faces (SDK 58 `useFonts` form). Declaring the faces under ONE
 * fontFamily is what lets every stylesheet keep its `fontWeight`: React Native picks
 * the face from the weight, as it does for the system font.
 */
const MANROPE = [
  {
    fontFamily: fonts.family,
    fontDefinitions: [
      { path: Manrope_400Regular, weight: 400 },
      { path: Manrope_500Medium, weight: 500 },
      { path: Manrope_600SemiBold, weight: 600 },
      { path: Manrope_700Bold, weight: 700 },
      { path: Manrope_800ExtraBold, weight: 800 },
    ],
  },
];

/**
 * React Navigation paints headers, tab bars and screen backgrounds itself, so
 * it needs our tokens too. Starting from DefaultTheme (the light one, since
 * Fresh Light in lesson 27) keeps its fonts and spacing; we only override the
 * colours (lesson 12).
 */
const navigationTheme: Theme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    // Transparent, so the page gradient below the navigator shows through every screen.
    background: 'transparent',
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  },
};

export default function App() {
  const [fontsLoaded, fontError] = useFonts(MANROPE);
  const fontsReady = fontsLoaded || Boolean(fontError); // a failed download still lets the app open
  // Lesson 35: the saved language (or the phone's) is read while the splash is up, so the first
  // screen already speaks it instead of flashing English. Reading AsyncStorage takes milliseconds.
  const [languageReady, setLanguageReady] = useState(false);

  // Lesson 36: the App lock switch is read in the same breath, so a locked app never shows a frame
  // of the ledger before the lock screen covers it.
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadLanguage(), loadAppLock()]).then(([language, lockOn]) => {
      if (cancelled) return;
      applyLanguage(store.dispatch, language, { save: false });
      store.dispatch(appLockLoaded(lockOn));
      setLanguageReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const ready = fontsReady && languageReady;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null; // the splash is still showing

  if (!isFirebaseConfigured) {
    return (
      <SafeAreaProvider>
        <SetupRequiredScreen />
        <StatusBar style="dark" />
      </SafeAreaProvider>
    );
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <DialogProvider>
          <ToastProvider>
            {/* Catches render errors from any screen; see ErrorBoundary.tsx */}
            {/* Design refresh (lesson 26): the page gradient behind the navigator, for the tab bar strip;
              every Screen paints the same gradient itself so pushed screens stay opaque. */}
            <Gradient tone="page" direction="vertical" style={{ flex: 1 }}>
              <ErrorBoundary>
                {/* Lesson 36: the lock screen covers the navigator without unmounting it. */}
                <AppLockGate>
                  <NavigationContainer theme={navigationTheme}>
                    <RootNavigator />
                  </NavigationContainer>
                </AppLockGate>
              </ErrorBoundary>
            </Gradient>
          </ToastProvider>
        </DialogProvider>
        {/* dark = ink icons, for the light page (lesson 27) */}
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </Provider>
  );
}
