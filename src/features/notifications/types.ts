/**
 * In-app notifications (lesson 16): the bell on the Home tab. These are the
 * app's own record of what it told the user (budget alerts today, due
 * reminders later), separate from the system tray, which the OS owns and
 * may clear at any time.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type NotificationTone = 'info' | 'success' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  tone: NotificationTone;
  icon?: IoniconName;
  /** ISO timestamp */
  createdAt: string;
  read: boolean;
}

/** What a feature supplies when it raises one; id, time and read state are added by the slice. */
export type NewNotification = Pick<AppNotification, 'title' | 'body' | 'tone' | 'icon'>;
