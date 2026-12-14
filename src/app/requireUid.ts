import { resolveLedgerUid } from '@/features/household/ledger';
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

/**
 * Lesson 25: data thunks write to the LEDGER being viewed, which may be a
 * household someone shared with this user. Only household management itself
 * (inviting, removing) keeps using requireUid, because you can only share
 * what is yours.
 */
export function requireLedgerUid(state: RootState): string {
  const uid = resolveLedgerUid(
    state.auth.user?.uid ?? null,
    state.household.activeLedgerUid,
    state.household.memberships,
    state.household.membershipsStatus,
  );
  if (!uid) throw new Error('You must be signed in to do that.');
  return uid;
}
