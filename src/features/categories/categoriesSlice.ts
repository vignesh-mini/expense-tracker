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
import type { CategoriesSnapshot } from './categoriesService';
import { CATEGORY_COLOR_CHOICES, type CustomCategory, type NewCategoryInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'cached' | 'succeeded' | 'failed';

interface CategoriesState {
  items: CustomCategory[];
  /** ids (built-in or custom) removed from the pickers; their old transactions still render */
  hidden: string[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: CategoriesState = { items: [], hidden: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

/** What the add thunk hands back: the id to select, and whether it was a removed one brought back. */
export interface AddedCategory {
  id: string;
  restored: boolean;
}

/**
 * Validation that needs STATE (is the name taken?) belongs in the thunk, not
 * the screen: the screen has no business knowing every other category name.
 * Validation that needs only the input (is it empty?) stays in the screen.
 */
export const addCustomCategory = createAsyncThunk<AddedCategory, NewCategoryInput, ThunkConfig>(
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
      const hidden = new Set(state.categories.hidden);

      // Every name in use, built-in or custom, with its id: a match on a REMOVED
      // category brings that one back instead of creating a twin with a new id
      // (its old transactions point at the old id).
      const known: { id: string; label: string }[] = [
        ...Object.entries(CATEGORY_META).map(([id, meta]) => ({ id, label: meta.label })),
        ...existing.map((item) => ({ id: item.id, label: item.name })),
      ];
      const match = known.find((entry) => entry.label.toLowerCase() === name.toLowerCase());
      if (match && hidden.has(match.id)) {
        await categoriesService.setCategoryHidden(uid, match.id, false);
        return { id: match.id, restored: true };
      }
      if (match) return rejectWithValue(`"${name}" already exists.`);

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
      return { id: category.id, restored: false };
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

/**
 * Removes a category from every picker, or restores it. Hiding instead of
 * deleting is deliberate: transactions, budgets and rules keep pointing at the
 * id, so history never turns into "Other". "Other" itself cannot be hidden:
 * it is the escape hatch and the door to creating a category.
 */
export const setCategoryHidden = createAsyncThunk<void, { id: string; hidden: boolean }, ThunkConfig>(
  'categories/setHidden',
  async ({ id, hidden }, { getState, rejectWithValue }) => {
    try {
      if (id === 'other') return rejectWithValue('"Other" always stays.');
      await categoriesService.setCategoryHidden(requireLedgerUid(getState()), id, hidden);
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
    liveReceived(state, action: PayloadAction<CategoriesSnapshot>) {
      state.status = 'succeeded';
      state.items = action.payload.items;
      state.hidden = action.payload.hidden;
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
          state.hidden = action.payload.hiddenCategories;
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
      // Like add: only `saving` flips; the snapshot after the write moves the id between lists.
      .addCase(setCategoryHidden.pending, (state) => {
        state.saving = true;
      })
      .addCase(setCategoryHidden.fulfilled, (state) => {
        state.saving = false;
      })
      .addCase(setCategoryHidden.rejected, (state) => {
        state.saving = false;
      })
      // Lesson 25: switching ledgers starts over, exactly like sign-out; the live hooks resubscribe.
      .addCase(ledgerSwitched, () => initialState)
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectCustomCategories: (state) => state.items,
    selectHiddenCategories: (state) => state.hidden,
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
export const {
  selectCustomCategories,
  selectHiddenCategories,
  selectCategoriesStatus,
  selectCategorySaving,
  selectCategoriesError,
} = categoriesSlice.selectors;

export default categoriesSlice.reducer;
