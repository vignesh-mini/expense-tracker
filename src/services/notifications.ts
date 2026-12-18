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
import { Linking, Platform } from 'react-native';

/**
 * Android groups notifications into CHANNELS, and the phone's Settings lets
 * the user mute each one on its own (iOS has no channels; the id is ignored
 * there). Budget alerts and due reminders are different interruptions, so
 * each gets its own channel (audit H4): before this everything posted on
 * `budget-alerts`, and muting "stop nagging me about food" also silenced
 * "rent is due tomorrow".
 */
export type NotificationChannel = 'budget-alerts' | 'reminders';

const CHANNELS: Record<NotificationChannel, { name: string; importance: AndroidImportance }> = {
  // HIGH = a heads-up banner with sound; DEFAULT would only land in the shade.
  'budget-alerts': { name: 'Budget alerts', importance: AndroidImportance.HIGH },
  reminders: { name: 'Due reminders', importance: AndroidImportance.HIGH },
};

/** The user's answer to "may this app notify you?", reduced to what a screen can act on. */
export type NotificationPermissionStatus = 'granted' | 'denied' | 'undetermined';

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

// Creating a channel is idempotent but not free; remember which ones exist for this launch.
const channelReady = new Set<NotificationChannel>();

/** Creates (or updates) one Android channel the first time something posts on it. */
async function ensureChannel(channel: NotificationChannel): Promise<void> {
  if (Platform.OS !== 'android' || channelReady.has(channel)) return;
  await Notifications.setNotificationChannelAsync(channel, CHANNELS[channel]);
  channelReady.add(channel);
}

/**
 * Ask at a moment that makes sense to the user (right after they set a
 * budget, or save a rule with a reminder), never at app launch. Returns true
 * if notifications are allowed.
 *
 * Android 13+ made POST_NOTIFICATIONS a RUNTIME permission: until the app has
 * asked, nothing it schedules is ever shown, and no error says so (audit H4).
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

/**
 * Where the user stands, WITHOUT prompting. expo's PermissionResponse carries
 * two booleans: `granted`, and `canAskAgain`, which turns false once the OS
 * prompt is spent (a refusal on iOS, a refusal or two on Android 13+). From
 * then on the only way back is the phone's Settings app, which is what a
 * screen needs to know: "undetermined" means a prompt would still appear,
 * "denied" means offer the Settings link instead.
 */
export async function getNotificationPermissionStatus(): Promise<NotificationPermissionStatus> {
  try {
    const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
    if (granted) return 'granted';
    return canAskAgain ? 'undetermined' : 'denied';
  } catch {
    // Unknown is treated as "could still ask" so a failed read never shows a false "off" warning.
    return 'undetermined';
  }
}

/**
 * Opens this app's own page in the phone's Settings, where the notification
 * switch (and, on Android, the per-channel switches) live. Neither OS offers
 * a deep link straight to the notification row; the app page is as close as
 * it gets, and react-native's Linking knows the route on both platforms.
 */
export async function openNotificationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch (error) {
    console.warn('Could not open the settings app', error);
  }
}

/**
 * Shows a notification immediately. Silently does nothing without permission.
 * `channel` only matters on Android; the default keeps every older caller
 * (budget alerts) exactly where it was.
 */
export async function sendLocalNotification(
  title: string,
  body: string,
  channel: NotificationChannel = 'budget-alerts',
): Promise<void> {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel(channel);
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      // null = "now" on iOS; Android wants to know which channel to post on.
      trigger: Platform.OS === 'android' ? { channelId: channel } : null,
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
 *
 * Still silent when permission is missing: the rule form asks for it on save
 * and the Recurring screen shows "Notifications are off" (audit H4), so the
 * silence here is no longer the only thing the user ever sees.
 */
export async function scheduleReminder(title: string, body: string, at: Date): Promise<void> {
  try {
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await ensureChannel('reminders');
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: at,
        ...(Platform.OS === 'android' ? { channelId: 'reminders' } : {}),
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
