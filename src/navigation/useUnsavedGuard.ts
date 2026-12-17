import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useCallback, useRef } from 'react';
import { useDialog } from '@/components/dialog';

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
        title: 'Discard changes?',
        message: `This ${what} has not been saved.`,
        confirmLabel: 'Discard',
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
