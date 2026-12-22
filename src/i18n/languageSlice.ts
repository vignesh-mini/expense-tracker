/**
 * Which language the UI speaks (lesson 35). In Redux, not in a React context,
 * for one reason: SELECTORS need it. `selectCategoryMetaMap` turns "food" into
 * "Food & drinks" or "உணவு", and every list, picker and chart reads labels
 * from that map. With the language in the store, the category names change
 * everywhere the moment the user switches, with no screen knowing why.
 *
 * Device-local, like Remember me: it is not reset on sign-out or ledger switch,
 * and it is saved in AsyncStorage (languageService), not Firestore.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AppDispatch } from '@/app/store';
import { saveLanguage } from './languageService';
import { setCurrentLanguage } from './locale';
import type { Language } from './types';

interface LanguageState {
  language: Language;
}

const initialState: LanguageState = { language: 'en' };

const languageSlice = createSlice({
  name: 'language',
  initialState,
  reducers: {
    languageSet(state, action: PayloadAction<Language>) {
      state.language = action.payload;
    },
  },
  selectors: {
    selectLanguage: (state) => state.language,
  },
});

export const { languageSet } = languageSlice.actions;
export const { selectLanguage } = languageSlice.selectors;
export default languageSlice.reducer;

/**
 * The one way to switch language: the date helpers first (so the re-render
 * that follows already formats dates in the new language), then the store,
 * then the saved preference. A plain function taking `dispatch`, not a thunk:
 * there is nothing to await or reject.
 */
export function applyLanguage(dispatch: AppDispatch, language: Language, { save = true } = {}): void {
  setCurrentLanguage(language);
  dispatch(languageSet(language));
  if (save) void saveLanguage(language);
}
