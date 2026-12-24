/**
 * Bank SMS reading (lesson 40, phase B): the ONLY file that talks to the app's
 * own native module, modules/kaasuplan-sms (Kotlin).
 *
 * `requireOptionalNativeModule` (from 'expo', SDK 58) returns null when the
 * module is not in the binary: in Expo Go, on iOS (Apple lets no app read SMS),
 * in Jest, and in the Play build where app.config.js blocks the permissions.
 * Every function below is then a harmless no-op and `smsReaderAvailable` is
 * false, so the screens simply do not offer the feature.
 *
 * What the native side does on its own, with the app closed: a receiver checks
 * each incoming SMS (bank sender, an amount, a money verb), queues it on the
 * phone and posts an "Add / Ignore" notification. JavaScript reads that queue
 * when the app opens; nothing here ever leaves the phone.
 */
import { requireOptionalNativeModule } from 'expo';
import { Linking, PermissionsAndroid, Platform } from 'react-native';

/** One queued bank SMS, as the native module stores it. */
export interface InboxSms {
  id: string;
  sender: string;
  body: string;
  /** ms since epoch */
  receivedAt: number;
}

/** The notification's words, in the app's language; "{amount}" is replaced on the phone. */
export interface SmsNotificationTexts {
  titleDebit: string;
  titleCredit: string;
  add: string;
  ignore: string;
  channel: string;
}

interface KaasuplanSmsModule {
  isSupported(): boolean;
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
  configure(texts: SmsNotificationTexts): void;
  pending(): InboxSms[];
  dismiss(id: string): void;
  catchUp(): Promise<number>;
  consumeOpenRequest(): string | null;
  addListener(event: 'onOpenSms', listener: (event: { id: string }) => void): { remove(): void };
}

const loaded = Platform.OS === 'android' ? requireOptionalNativeModule<KaasuplanSmsModule>('KaasuplanSms') : null;
// The Play build still contains the module but blocks the permission (app.config.js): treat it as absent.
const native = loaded?.isSupported() ? loaded : null;

export const smsReaderAvailable = native !== null;

export function isSmsReadingOn(): boolean {
  return native?.isEnabled() ?? false;
}

export type TurnOnResult = 'on' | 'denied' | 'blocked';

/**
 * Asks for RECEIVE_SMS (new messages) and READ_SMS (catching up), then switches
 * the receiver on. 'blocked' means the user chose "Don't ask again": only the
 * phone's Settings can change that, so the screen offers to open them.
 */
export async function turnOnSmsReading(texts: SmsNotificationTexts): Promise<TurnOnResult> {
  if (!native) return 'denied';
  const result = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.RECEIVE_SMS,
    PermissionsAndroid.PERMISSIONS.READ_SMS,
  ]);
  const values = Object.values(result);
  if (values.every((value) => value === PermissionsAndroid.RESULTS.GRANTED)) {
    native.configure(texts);
    native.setEnabled(true);
    return 'on';
  }
  return values.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) ? 'blocked' : 'denied';
}

/** Off also empties the waiting list on the phone. The permission stays until the user revokes it. */
export function turnOffSmsReading(): void {
  native?.setEnabled(false);
}

export function openAppSettings(): Promise<void> {
  return Linking.openSettings();
}

/** Keeps the notification's words in step with the app's language. */
export function configureSmsTexts(texts: SmsNotificationTexts): void {
  native?.configure(texts);
}

/** Reads the inbox for anything the receiver missed, then returns everything waiting. */
export async function loadSmsInbox(): Promise<InboxSms[]> {
  if (!native) return [];
  await native.catchUp();
  return native.pending();
}

/** Added or ignored: off the phone's list, and its notification cleared. */
export function dismissSms(id: string): void {
  native?.dismiss(id);
}

/** The SMS a notification LAUNCHED the app for, once. */
export function consumeSmsOpenRequest(): string | null {
  return native?.consumeOpenRequest() ?? null;
}

/** A notification tapped while the app was already running. Returns the unsubscribe. */
export function onSmsOpened(listener: (id: string) => void): () => void {
  if (!native) return () => {};
  const subscription = native.addListener('onOpenSms', (event) => listener(event.id));
  return () => subscription.remove();
}
