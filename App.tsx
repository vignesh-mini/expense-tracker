/**
 * App root: nothing but PROVIDERS.
 *
 *   <Provider>             makes the Redux store reachable from every component
 *   <SafeAreaProvider>     measures notches / home indicators for <SafeAreaView>
 *   <NavigationContainer>  owns navigation state (one per app)
 *
 * Order matters only in one place: RootNavigator uses Redux hooks, so it must
 * be inside <Provider>.
 */
import { DarkTheme, NavigationContainer, type Theme } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from '@/app/store';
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
    background: colors.background,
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
        <NavigationContainer theme={navigationTheme}>
          <RootNavigator />
        </NavigationContainer>
        {/* light = white icons, for a dark background */}
        <StatusBar style="light" />
      </SafeAreaProvider>
    </Provider>
  );
}
