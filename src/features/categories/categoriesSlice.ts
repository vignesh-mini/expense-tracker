import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { requireUid } from '@/app/requireUid';
import type { RootState } from '@/app/store';
import { userChanged } from '@/features/auth/authSlice';
import { CATEGORY_META } from '@/features/expenses/categories';
import { toErrorMessage } from '@/services/firebaseErrors';
import * as categoriesService from './categoriesService';
import { CATEGORY_COLOR_CHOICES, type CustomCategory, type NewCategoryInput } from './types';

type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

interface CategoriesState {
  items: CustomCategory[];
  status: RequestStatus;
  error: string | null;
  saving: boolean;
}

const initialState: CategoriesState = { items: [], status: 'idle', error: null, saving: false };

type ThunkConfig = { state: RootState; rejectValue: string };

export const fetchCustomCategories = createAsyncThunk<CustomCategory[], void, ThunkConfig>(
  'categories/fetch',
  async (_, { getState, rejectWithValue }) => {
    try {
      return await categoriesService.fetchCustomCategories(requireUid(getState()));
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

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
      const uid = requireUid(state);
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
      // The whole list is written back: one document, one source of truth.
      await categoriesService.saveCustomCategories(uid, [...existing, category]);
      return category;
    } catch (error) {
      return rejectWithValue(toErrorMessage(error));
    }
  },
);

const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomCategories.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCustomCategories.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.items = action.payload;
      })
      .addCase(fetchCustomCategories.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload ?? 'Could not load your categories.';
      })
      .addCase(addCustomCategory.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(addCustomCategory.fulfilled, (state, action) => {
        state.saving = false;
        state.items.push(action.payload);
      })
      .addCase(addCustomCategory.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload ?? 'Could not add the category.';
      })
      .addCase(userChanged, (state, action) => (action.payload ? state : initialState));
  },
  selectors: {
    selectCustomCategories: (state) => state.items,
    selectCategoriesStatus: (state) => state.status,
    selectCategorySaving: (state) => state.saving,
    selectCategoriesError: (state) => state.error,
  },
});

export const { selectCustomCategories, selectCategoriesStatus, selectCategorySaving, selectCategoriesError } =
  categoriesSlice.selectors;

export default categoriesSlice.reducer;
