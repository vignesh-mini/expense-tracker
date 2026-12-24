/**
 * Lesson 49: tags derived from the entries. Memoized on the transaction list;
 * `selectTagDetail(state, key)` remembers each tag separately (reselect 5).
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import { allTags, tagDetail } from './tags';

export const selectAllTags = createSelector([selectAllTransactions], allTags);

export const selectTagDetail = createSelector(
  [selectAllTransactions, (_state: RootState, key: string) => key],
  tagDetail,
);
