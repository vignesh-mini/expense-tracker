import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAuthUser } from '@/features/auth/authSlice';
import { selectActiveLedgerUid, selectMemberships, selectMembershipsStatus } from './householdSlice';
import { resolveLedgerUid } from './ledger';
import type { LedgerScope } from './types';

const selectOwnUid = (state: RootState) => state.auth.user?.uid ?? null;

/** The uid whose `users/{uid}` tree the app reads and writes right now. */
export const selectLedgerUid = createSelector(
  [selectOwnUid, selectActiveLedgerUid, selectMemberships, selectMembershipsStatus],
  resolveLedgerUid,
);

export const selectLedgerScope = createSelector(
  [selectOwnUid, selectLedgerUid, selectMemberships],
  (ownUid, ledgerUid, memberships): LedgerScope | null => {
    if (!ledgerUid) return null;
    if (ledgerUid === ownUid) return { uid: ledgerUid, own: true, label: 'My ledger' };
    const membership = memberships.find((m) => m.ownerUid === ledgerUid);
    return { uid: ledgerUid, own: false, label: membership?.householdName ?? 'Shared ledger' };
  },
);

/** Every ledger this user can open: their own first, then each household shared with them. */
export const selectLedgerOptions = createSelector([selectAuthUser, selectMemberships], (user, memberships) => [
  { uid: user?.uid ?? '', label: 'My ledger', hint: user?.email ?? '' },
  ...memberships.map((m) => ({
    uid: m.ownerUid,
    label: m.householdName,
    hint: `shared by ${m.ownerName || 'someone'}`,
  })),
]);
