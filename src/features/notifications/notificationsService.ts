/**
 * Device-local storage for the notification tray. Notifications are not
 * synced to Firestore on purpose: they are a log of what THIS device told
 * you, cheap to lose and pointless to pay reads for. The key includes the
 * uid so two people sharing a phone never see each other's tray.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppNotification } from './types';

const keyFor = (uid: string) => `notifications.${uid}`;

export async function loadNotifications(uid: string): Promise<AppNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(uid));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AppNotification[]) : [];
  } catch {
    return []; // a corrupt tray must never block the app
  }
}

export async function saveNotifications(uid: string, items: AppNotification[]): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(uid), JSON.stringify(items));
  } catch {
    // best effort
  }
}
