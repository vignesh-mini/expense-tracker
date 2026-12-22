import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { useDialog } from '@/components/dialog';
import { currentStrings } from '@/i18n/locale';

/**
 * "Discard changes?" for a form (lesson 29). While `dirty` is true, every way of leaving the screen
 * (header back, the Android back button, the iOS swipe) is intercepted and asks first.
 *
 * The form's own exits (after Save or Delete) must not ask, so the hook returns `release`: call it
 * right before `navigation.goBack()`. It flips a ref rather than state because the navigation call
 * happens in the same tick, before a state update could re-render with `dirty` false.
 *
 * Docs: https://reactnavigation.org/docs/preventing-going-back
 */
export function useUnsavedGuard(dirty: boolean, what = 'entry'): () => void {
  const navigation = useNavigation();
  const dialog = useDialog();
  const released = useRef(false);

  usePreventRemove(dirty, ({ data }) => {
    // Re-dispatching the intercepted action lets it through (React Navigation marks it as seen).
    if (released.current) {
      navigation.dispatch(data.action);
      return;
    }
    void dialog
      .confirm({
        title: currentStrings().common.discardTitle,
        message: currentStrings().common.discardMessage,
        confirmLabel: currentStrings().common.discard,
        destructive: true,
        icon: 'trash-outline',
      })
      .then((confirmed) => {
        if (confirmed) navigation.dispatch(data.action);
      });
  });

  return useCallback(() => {
    released.current = true;
  }, []);
}

/** The values a form keeps in state: strings, numbers, flags and nullable ids, nothing nested. */
type Draft = Record<string, string | number | boolean | null>;

/**
 * The common case of the guard (release audit M13): a form whose inputs all live in `useState`.
 * Pass them as ONE flat object on every render; the first render's values are the baseline, and
 * the form is dirty while any field differs from it. Comparing the whole draft is the point: the
 * first version only watched the typed fields, so changing the category, date, account or goal and
 * pressing Back lost the change without asking.
 *
 * Returns `release`, exactly like `useUnsavedGuard`.
 */
export function useUnsavedDraft<T extends Draft>(draft: T, what = 'entry'): () => void {
  // useState with the first draft (not useRef) because the baseline is part of what this render
  // derives from; it is never updated, so the initialiser runs once and the object stays put.
  const [initial] = useState(draft);
  const dirty = (Object.keys(draft) as (keyof T)[]).some((key) => draft[key] !== initial[key]);
  return useUnsavedGuard(dirty, what);
}
