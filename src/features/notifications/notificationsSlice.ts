import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { userChanged } from '@/features/auth/authSlice';
import { MAX_NOTIFICATIONS, mergeNotifications } from './tray';
import type { AppNotification, NewNotification } from './types';

interface NotificationsState {
  items: AppNotification[];
  /** false until the device-local tray has been read; saving before that would wipe it */
  loaded: boolean;
}

const initialState: NotificationsState = { items: [], loaded: false };

/**
 * A slice with NO thunks: nothing here talks to a server. Persistence is a
 * side effect handled by useNotificationsSync, which watches `items` and
 * writes them to AsyncStorage. The reducers stay pure.
 */
const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    // MERGED, not replaced (audit L8): a budget alert raised before the disk read finished stays.
    notificationsLoaded(state, action: PayloadAction<AppNotification[]>) {
      state.items = mergeNotifications(state.items, action.payload);
      state.loaded = true;
    },
    /**
     * A `prepare` callback: ids and timestamps are made HERE, when the action
     * is created, not inside the reducer. Reducers must be pure (same input,
     * same output), and `nanoid()` / `new Date()` are the opposite of that.
     */
    notificationAdded: {
      reducer(state, action: PayloadAction<AppNotification>) {
        state.items.unshift(action.payload);
        if (state.items.length > MAX_NOTIFICATIONS) state.items.length = MAX_NOTIFICATIONS;
      },
      prepare(input: NewNotification) {
        return { payload: { id: nanoid(), createdAt: new Date().toISOString(), read: false, ...input } };
      },
    },
    allNotificationsRead(state) {
      for (const item of state.items) item.read = true;
    },
    notificationsCleared(state) {
      state.items = [];
    },
  },
  extraReducers: (builder) => {
    builder.addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectNotifications: (state) => state.items,
    selectNotificationsLoaded: (state) => state.loaded,
    // Returns a number, so useSelector compares by value and never re-renders needlessly.
    selectUnreadCount: (state) => state.items.filter((item) => !item.read).length,
  },
});

export const { notificationsLoaded, notificationAdded, allNotificationsRead, notificationsCleared } =
  notificationsSlice.actions;
export const { selectNotifications, selectNotificationsLoaded, selectUnreadCount } = notificationsSlice.selectors;

export default notificationsSlice.reducer;
