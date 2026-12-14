/**
 * Local notifications, isolated behind a tiny service so the rest of the app
 * never imports expo-notifications directly (same idea as firebase.ts).
 *
 * LOCAL vs REMOTE (push) notifications:
 *   - Local: the app itself asks the OS to show a banner. No server, no token.
 *     Works in Expo Go. This is all a budget alert needs.
 *   - Remote: a server sends a message through Apple/Google to the device.
 *     Needs a push token and, since SDK 53, a development build on Android.
 *
 * Verified against https://docs.expo.dev/versions/v58.0.0/sdk/notifications/
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'budget-alerts';

// What to do when a notification arrives while the app is in the FOREGROUND.
// Without a handler the OS stays silent in that case, which is exactly when a
// budget alert fires (the user just saved an expense).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

let channelReady = false;

/** Android groups notifications into user-manageable channels; iOS has none. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Budget alerts',
    importance: AndroidImportance.HIGH,
  });
  channelReady = true;
}

/**
 * Ask at a moment that makes sense to the user (right after they set a
 * budget), never at app launch. Returns true if notifications are allowed.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

/** Shows a notification immediately. Silently does nothing without permission. */
export async function sendLocalNotification(title: string, body: string): Promise<void> {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      // null = "now" on iOS; Android wants to know which channel to post on.
      trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
    });
  } catch (error) {
    // A failed notification must never break the app flow that triggered it.
    console.warn('Could not show notification', error);
  }
}

/**
 * Reminders for the future (lesson 18): the OS fires these even if the app
 * is closed. A `date` trigger is one-shot; the recurring processor re-creates
 * the whole set whenever rules change, so nothing here tracks ids.
 */
export async function scheduleReminder(title: string, body: string, at: Date): Promise<void> {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel();
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
    });
  } catch (error) {
    console.warn('Could not schedule reminder', error);
  }
}

export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // nothing scheduled, or no permission: both fine
  }
}
