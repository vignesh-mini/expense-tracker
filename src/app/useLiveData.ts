/**
 * One hook for every "keep this slice in sync with Firestore" need (lesson 23).
 *
 * Before: each feature fetched once (`getDocs`) and then patched its own list
 * after every write. After: each feature SUBSCRIBES (`onSnapshot`); Firestore
 * calls back with the current documents now and again after every change,
 * from this device or any other. The slice stops guessing and simply stores
 * what the last snapshot said.
 *
 * The hook owns the lifecycle: subscribe when a user is signed in, unsubscribe
 * when the component unmounts or the user changes. Returning the unsubscribe
 * function from the effect is the whole cleanup story.
 */
import type { ActionCreatorWithoutPayload, ActionCreatorWithPayload } from '@reduxjs/toolkit';
import { useEffect } from 'react';
import { selectAuthUser } from '@/features/auth/authSlice';
import { toErrorMessage } from '@/services/firebaseErrors';
import { useAppDispatch, useAppSelector } from './hooks';

export type Unsubscribe = () => void;

/** A service function that starts listening and returns how to stop. */
export type LiveSource<T> = (uid: string, onData: (data: T) => void, onError: (error: unknown) => void) => Unsubscribe;

/** The three actions a slice exposes for its live data. */
export interface LiveActions<T> {
  started: ActionCreatorWithoutPayload;
  received: ActionCreatorWithPayload<T>;
  failed: ActionCreatorWithPayload<string>;
}

export function useLiveData<T>(source: LiveSource<T>, actions: LiveActions<T>): void {
  const dispatch = useAppDispatch();
  const uid = useAppSelector(selectAuthUser)?.uid ?? null;

  useEffect(() => {
    if (!uid) return;
    dispatch(actions.started());
    return source(
      uid,
      (data) => dispatch(actions.received(data)),
      (error) => dispatch(actions.failed(toErrorMessage(error))),
    );
    // `source` and `actions` are module-level constants, so this runs once per user.
  }, [uid, dispatch, source, actions]);
}
