import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Modal } from 'react-native';
import { DialogCard, type DialogCardHandle } from './DialogCard';
import type { AlertOptions, ConfirmOptions, DialogApi, DialogOptions } from './types';
import { currentStrings } from '@/i18n/locale';

/** A dialog waiting for its turn: what to show, and whom to tell the result. */
interface Pending {
  id: number;
  options: DialogOptions;
  resolve: (index: number) => void;
}

const DialogContext = createContext<DialogApi | null>(null);

/**
 * Mounted ONCE in App.tsx, above the navigator. Owns a queue of pending
 * dialogs and renders the head of the queue inside a transparent Modal.
 *
 * Why a queue and not a single "current" slot? Two alerts can fire in the
 * same tick (a save error and a budget alert, say). With one slot the second
 * would overwrite the first and its promise would never settle. With a queue
 * they show one after the other, each resolving its own caller.
 *
 * Why React Native's Modal at all? It renders in a separate native window
 * above everything, including navigation headers and the tab bar, so the
 * provider can live anywhere in the tree and still cover the whole screen.
 */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Pending[]>([]);
  const nextId = useRef(0);
  const cardRef = useRef<DialogCardHandle>(null);

  // useMemo with no dependencies: ONE api object for the life of the app, so
  // an effect that lists `dialog` as a dependency never re-runs because of it.
  // Nothing inside reads component state; setQueue's functional form is enough.
  const api = useMemo<DialogApi>(() => {
    const show = (options: DialogOptions) =>
      new Promise<number>((resolve) => {
        Keyboard.dismiss(); // a dialog over an open keyboard looks broken
        nextId.current += 1;
        setQueue((current) => [...current, { id: nextId.current, options, resolve }]);
      });

    return {
      show,
      async alert(
        title: string,
        message?: string,
        { okLabel = currentStrings().common.ok, ...rest }: AlertOptions = {},
      ) {
        await show({ title, message, ...rest, actions: [{ label: okLabel }] });
      },
      async confirm({
        // Default labels are read when the dialog opens (lesson 35), not when the provider mounted.
        confirmLabel = currentStrings().common.confirm,
        cancelLabel = currentStrings().common.cancel,
        destructive = false,
        tone,
        ...rest
      }: ConfirmOptions) {
        const index = await show({
          ...rest,
          tone: tone ?? (destructive ? 'danger' : 'info'),
          actions: [
            { label: cancelLabel, variant: 'ghost' },
            { label: confirmLabel, variant: destructive ? 'danger' : 'primary' },
          ],
        });
        return index === 1;
      },
    };
  }, []);

  const current = queue[0] ?? null;

  function handleClose(index: number) {
    current?.resolve(index);
    // Drop the head; if another dialog is waiting it mounts immediately
    // (new `key`, so it gets its own enter animation).
    setQueue((rest) => rest.slice(1));
  }

  return (
    <DialogContext.Provider value={api}>
      {children}
      <Modal
        visible={current !== null}
        transparent
        animationType="none" // the card animates itself (see DialogCard)
        statusBarTranslucent // Android: the scrim covers the status bar too...
        navigationBarTranslucent // ...and the gesture / navigation bar
        onRequestClose={() => cardRef.current?.dismiss()} // Android back button
      >
        {current ? <DialogCard key={current.id} ref={cardRef} {...current.options} onClose={handleClose} /> : null}
      </Modal>
    </DialogContext.Provider>
  );
}

/** The app's dialog. Throws early if the provider is missing, instead of failing silently later. */
export function useDialog(): DialogApi {
  const api = useContext(DialogContext);
  if (!api) throw new Error('useDialog() needs a <DialogProvider> above it (see App.tsx)');
  return api;
}
