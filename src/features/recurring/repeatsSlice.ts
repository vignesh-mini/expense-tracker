/**
 * "Not a repeat" (lesson 43): the suggestions the user waved away, so the
 * detector stops offering them. Everything else about a suggestion is derived
 * (repeats.ts); this list is the one thing that cannot be.
 *
 * Device-local and per LEDGER, like the notification tray: a dismissal is a
 * small preference about one ledger's entries, cheap to lose, not worth a
 * Firestore document and a rules change. `uid` says whose list is loaded, so
 * a ledger switch (lesson 25) loads the other one.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { ledgerSwitched } from '@/app/ledgerActions';
import { userChanged } from '@/features/auth/authSlice';

interface RepeatsState {
  /** the ledger whose list is loaded; null = nothing loaded yet */
  uid: string | null;
  dismissed: string[];
}

const initialState: RepeatsState = { uid: null, dismissed: [] };

const repeatsSlice = createSlice({
  name: 'repeats',
  initialState,
  reducers: {
    dismissedRepeatsLoaded(state, action: PayloadAction<{ uid: string; keys: string[] }>) {
      state.uid = action.payload.uid;
      state.dismissed = action.payload.keys;
    },
    repeatDismissed(state, action: PayloadAction<string>) {
      if (!state.dismissed.includes(action.payload)) state.dismissed.push(action.payload);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(userChanged, (state, action) => (action.payload ? state : initialState));
    builder.addCase(ledgerSwitched, () => initialState);
  },
  selectors: {
    selectDismissedRepeats: (state) => state.dismissed,
    selectDismissedRepeatsUid: (state) => state.uid,
  },
});

export const { dismissedRepeatsLoaded, repeatDismissed } = repeatsSlice.actions;
export const { selectDismissedRepeats, selectDismissedRepeatsUid } = repeatsSlice.selectors;
export default repeatsSlice.reducer;
