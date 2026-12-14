/**
 * Dispatched when the user switches between their own ledger and a household
 * (lesson 25). Every data slice resets on it, exactly as on sign-out, and the
 * live hooks resubscribe under the new ledger's uid. In its own file so the
 * data slices need not import the household slice.
 */
import { createAction } from '@reduxjs/toolkit';

/** payload: the ledger owner's uid, or null for "my own ledger" */
export const ledgerSwitched = createAction<string | null>('ledger/switched');
