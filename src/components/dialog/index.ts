/**
 * Public surface of the dialog. Screens import from '@/components/dialog' and
 * never reach into DialogCard, so the visuals can change without touching callers.
 */
export { DialogProvider, useDialog } from './DialogProvider';
export { DISMISSED } from './types';
export type { AlertOptions, ConfirmOptions, DialogAction, DialogApi, DialogOptions, DialogTone } from './types';
