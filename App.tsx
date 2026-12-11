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
import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from '@/app/store';
import { SetupRequiredScreen } from '@/components/SetupRequiredScreen';
import { RootNavigator } from '@/navigation/RootNavigator';
import { isFirebaseConfigured } from '@/services/firebase';

export default function App() {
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
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </Provider>
  );
}
