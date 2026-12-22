/**
 * Runs before every test file (package.json `jest.setupFiles`). Only NATIVE
 * things that do not exist in Node are replaced here: AsyncStorage (with its
 * library's own Jest mock), icon fonts, and the one app wrapper around
 * expo-notifications. Screens, slices and selectors always run for real.
 *
 * `jest.mock` calls are hoisted above every import, so their factories must
 * load modules with `require`; that is the one place the rule below is off.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The app's notifications wrapper (the only importer of expo-notifications) installs a native
// handler when it loads, which Node cannot do. Tests get the same functions, doing nothing.
jest.mock('@/services/notifications', () => ({
  requestNotificationPermission: jest.fn(async () => true),
  getNotificationPermissionStatus: jest.fn(async () => 'granted'),
  openNotificationSettings: jest.fn(async () => {}),
  sendLocalNotification: jest.fn(async () => {}),
  scheduleReminder: jest.fn(async () => {}),
  cancelAllReminders: jest.fn(async () => {}),
}));

// Icon fonts load through expo-font/expo-asset, which need the native asset system. A test only
// cares THAT an icon is there, so each icon renders as an empty view carrying its name.
jest.mock('@expo/vector-icons/Ionicons', () => {
  const { View } = require('react-native');
  const Icon = ({ name }: { name: string }) => <View testID={`icon-${name}`} />;
  return { __esModule: true, default: Icon };
});
