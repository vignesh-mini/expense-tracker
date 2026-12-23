import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAuthUser } from '@/features/auth/authSlice';
import { selectActiveLedgerUid, selectMemberships, selectMembershipsStatus } from './householdSlice';
import { resolveLedgerUid } from './ledger';
import type { LedgerScope } from './types';
import { selectLanguage } from '@/i18n/languageSlice';
import { stringsFor } from '@/i18n/locale';

const selectOwnUid = (state: RootState) => state.auth.user?.uid ?? null;

/** The uid whose `users/{uid}` tree the app reads and writes right now. */
export const selectLedgerUid = createSelector(
  [selectOwnUid, selectActiveLedgerUid, selectMemberships, selectMembershipsStatus],
  resolveLedgerUid,
);

export const selectLedgerScope = createSelector(
  [selectOwnUid, selectLedgerUid, selectMemberships, selectLanguage],
  (ownUid, ledgerUid, memberships, language): LedgerScope | null => {
    if (!ledgerUid) return null;
    // The labels are words, so the language is an input (lesson 35): a switch recomputes them.
    const t = stringsFor(language).household;
    if (ledgerUid === ownUid) return { uid: ledgerUid, own: true, label: t.myLedger };
    const membership = memberships.find((m) => m.ownerUid === ledgerUid);
    return { uid: ledgerUid, own: false, label: membership?.householdName ?? t.sharedLedger };
  },
);

/** Every ledger this user can open: their own first, then each household shared with them. */
export const selectLedgerOptions = createSelector(
  [selectAuthUser, selectMemberships, selectLanguage],
  (user, memberships, language) => {
    const t = stringsFor(language).household;
    return [
      { uid: user?.uid ?? '', label: t.myLedger, hint: user?.email ?? '' },
      ...memberships.map((m) => ({
        uid: m.ownerUid,
        label: m.householdName,
        hint: t.sharedBy(m.ownerName || t.someone),
      })),
    ];
  },
);
