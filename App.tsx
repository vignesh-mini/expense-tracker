/**
 * App root: nothing but PROVIDERS.
 *
 *   <Provider>             makes the Redux store reachable from every component
 *   <SafeAreaProvider>     measures notches / home indicators for <SafeAreaView>
 *   <DialogProvider>       hosts the app's one dialog (our replacement for Alert.alert)
 *   <NavigationContainer>  owns navigation state (one per app)
 *
 * Order matters in two places: RootNavigator uses Redux hooks, so it must be
 * inside <Provider>; screens and hooks call useDialog(), so the navigator must
 * be inside <DialogProvider>.
 */
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from '@/app/store';
import { DialogProvider } from '@/components/dialog';
import { Gradient } from '@/components/Gradient';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { SetupRequiredScreen } from '@/components/SetupRequiredScreen';
import { RootNavigator } from '@/navigation/RootNavigator';
import { isFirebaseConfigured } from '@/services/firebase';
import { colors } from '@/theme';

/**
 * React Navigation paints headers, tab bars and screen backgrounds itself, so
 * it needs our tokens too. Starting from DarkTheme keeps its fonts and spacing;
 * we only override the colours (lesson 12).
 */
const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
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
  if (!isFirebaseConfigured) {
    return (
      <SafeAreaProvider>
        <SetupRequiredScreen />
        <StatusBar style="light" />
      </SafeAreaProvider>
    );
  }

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <DialogProvider>
          {/* Catches render errors from any screen; see ErrorBoundary.tsx */}
          {/* Design refresh (lesson 26): the page gradient behind the navigator, for the tab bar strip;
              every Screen paints the same gradient itself so pushed screens stay opaque. */}
          <Gradient tone="page" direction="vertical" style={{ flex: 1 }}>
            <ErrorBoundary>
              <NavigationContainer theme={navigationTheme}>
                <RootNavigator />
              </NavigationContainer>
            </ErrorBoundary>
          </Gradient>
        </DialogProvider>
        {/* light = white icons, for a dark background */}
        <StatusBar style="light" />
      </SafeAreaProvider>
    </Provider>
  );
}
