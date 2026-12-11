/**
 * The dialog's public vocabulary. Kept in its own file so the provider, the
 * card and every caller agree on one set of names without importing each
 * other's implementation.
 */
import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ButtonVariant } from '../Button';

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

/** The colour story of a dialog: which tint the icon halo gets, which glow. */
export type DialogTone = 'info' | 'success' | 'warning' | 'danger';

export interface DialogAction {
  label: string;
  /** defaults: the LAST action is "primary" (gradient), the rest are "ghost" */
  variant?: ButtonVariant;
}

export interface DialogOptions {
  title: string;
  message?: string;
  /** defaults to "info" */
  tone?: DialogTone;
  /** overrides the tone's default icon, e.g. "mail-open-outline" for "check your inbox" */
  icon?: IoniconName;
  /** defaults to a single "OK" */
  actions?: DialogAction[];
  /** tapping outside / the Android back button closes it (resolves DISMISSED). Default true. */
  dismissable?: boolean;
}

export interface AlertOptions extends Pick<DialogOptions, 'tone' | 'icon'> {
  okLabel?: string;
}

export interface ConfirmOptions extends Pick<DialogOptions, 'title' | 'message' | 'tone' | 'icon'> {
  confirmLabel?: string;
  cancelLabel?: string;
  /** a delete: red confirm button and the danger tone, unless `tone` says otherwise */
  destructive?: boolean;
}

/** What `show()` resolves with when the user tapped outside or pressed back. */
export const DISMISSED = -1;

/**
 * Promise-based on purpose. `Alert.alert` takes callbacks inside a button
 * config; with promises, "ask, then delete" is an `if`, and "show, then go
 * back" is two lines in sequence (see AddEditExpenseScreen, ImportExpensesScreen).
 */
export interface DialogApi {
  /** Resolves with the index of the tapped action, or DISMISSED. */
  show(options: DialogOptions): Promise<number>;
  /** One button, nothing to decide. Resolves when it is tapped. */
  alert(title: string, message?: string, options?: AlertOptions): Promise<void>;
  /** Cancel / confirm. Resolves true only when the confirm button was tapped. */
  confirm(options: ConfirmOptions): Promise<boolean>;
}
