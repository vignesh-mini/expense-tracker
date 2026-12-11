import type { RootState } from './store';

/**
 * Thunks call this instead of every screen passing the uid around.
 * It THROWS when signed out; each thunk's try/catch turns that into a
 * rejectWithValue, so screens see a normal error message.
 */
export function requireUid(state: RootState): string {
  const uid = state.auth.user?.uid;
  if (!uid) throw new Error('You must be signed in to do that.');
  return uid;
}
