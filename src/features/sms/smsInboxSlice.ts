/**
 * Bank SMS waiting to be checked (lesson 40, phase B). Device-local, like the
 * language and App lock: the SMS are this PHONE's, so the slice is not reset
 * on a ledger switch, and nothing in it goes to Firestore.
 *
 * The real list lives in the native module (the receiver fills it while the
 * app is closed); this slice is the copy the screens render, refreshed by
 * useBankSms whenever the app comes to the front.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { InboxSms } from '@/services/smsReader';

interface SmsInboxState {
  /** the user's "Read bank SMS automatically" switch, mirrored from the phone */
  on: boolean;
  items: InboxSms[];
}

const initialState: SmsInboxState = { on: false, items: [] };

const smsInboxSlice = createSlice({
  name: 'smsInbox',
  initialState,
  reducers: {
    smsReadingSet(state, action: PayloadAction<boolean>) {
      state.on = action.payload;
      if (!action.payload) state.items = [];
    },
    smsInboxLoaded(state, action: PayloadAction<InboxSms[]>) {
      state.items = action.payload;
    },
    smsDismissed(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.id !== action.payload);
    },
  },
  selectors: {
    selectSmsReadingOn: (state) => state.on,
    selectSmsInbox: (state) => state.items,
  },
});

export const { smsReadingSet, smsInboxLoaded, smsDismissed } = smsInboxSlice.actions;
export const { selectSmsReadingOn, selectSmsInbox } = smsInboxSlice.selectors;
export default smsInboxSlice.reducer;
