import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { cacheRestored } from '@/app/cacheActions';
import { ledgerSwitched } from '@/app/ledgerActions';
import { requireSynced } from '@/app/loadingSelectors';
import { requireLedgerUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { CATEGORY_META } from '@/features/expenses/categories';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as categoriesService from './categoriesService';
import { CATEGORY_COLOR_CHOICES, type CustomCategory, type NewCategoryInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface CategoriesState {
  items: CustomCategory[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: CategoriesState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

/**
 * Validation that needs STATE (is the name taken?) belongs in the thunk, not
 * the screen: the screen has no business knowing every other category name.
 * Validation that needs only the input (is it empty?) stays in the screen.
 */
export const addCustomCategory = createAsyncThunk<CustomCategory, NewCategoryInput, ThunkConfig>(
  'categories/add',
  async (input, { getState, rejectWithValue }) => {
    try {
      const state = getState();
      const uid = requireLedgerUid(state);
      // Audit H8: the name check and the colour round-robin below read the list, so the list
      // must be the server's, not the disk cache's (status 'cached') or an empty 'loading' one.
      requireSynced(state.categories.status, 'categories');
      const existing = state.categories.items;
      const name = input.name.trim();

      const taken = [
        ...Object.values(CATEGORY_META).map((meta) => meta.label),
        ...existing.map((item) => item.name),
      ].map((label) => label.toLowerCase());
      if (taken.includes(name.toLowerCase())) return rejectWithValue(`"${name}" already exists.`);

      const category: CustomCategory = {
        id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        icon: input.icon,
        // round-robin through the palette so neighbours differ
        color: CATEGORY_COLOR_CHOICES[existing.length % CATEGORY_COLOR_CHOICES.length],
        createdAt: new Date().toISOString(),
      };
      // Only the NEW category travels (arrayUnion); the server appends it to whatever is there.
      await categoriesService.addCustomCategory(uid, category);
      return category;
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {
    // Lesson 23: the single categories document is watched live; the write
    // thunk no longer pushes, the snapshot after its setDoc does.
    liveStarted(state) {
      if (state.status === 'idle') state.status = 'loading';
      state.error = null;
    },
    liveReceived(state, action: PayloadAction<CustomCategory[]>) {
      state.status = 'succeeded';
      state.items = action.payload;
    },
    liveFailed(state, action: PayloadAction<string>) {
      state.status = 'failed';
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(cacheRestored, (state, action) => {
        if (state.status === 'idle' || state.status === 'loading') {
          state.items = action.payload.categories;
          state.status = 'cached';
        }
      })
      .addCase(addCustomCategory.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(addCustomCategory.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(addCustomCategory.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not add the category.';
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectCustomCategories: (state) => state.items,
    selectCategoriesStatus: (state) => state.status,
    selectCategorySaving: (state) => state.saving,
    selectCategoriesError: (state) => state.error,
  },
});

export const categoriesLive = {
  started: categoriesSlice.actions.liveStarted,
  received: categoriesSlice.actions.liveReceived,
  failed: categoriesSlice.actions.liveFailed,
};
export const { selectCustomCategories, selectCategoriesStatus, selectCategorySaving, selectCategoriesError } =
  categoriesSlice.selectors;

export default categoriesSlice.reducer;
