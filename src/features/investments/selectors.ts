/**
 * Investments joined with the transactions that fund them (lesson 54), the
 * goals pattern: entries grouped by `holdingId` once, then each holding
 * summarised by math.ts. `today` is an argument, like every dated selector.
 */
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/app/store';
import { selectAllTransactions } from '@/features/expenses/selectors';
import type { Transaction } from '@/features/expenses/types';
import { selectHoldings } from './investmentsSlice';
import { portfolio, summarizeHolding, type HoldingSummary } from './math';
import type { Holding } from './types';

/** Tagged entries grouped by holding id. */
export const selectEntriesByHolding = createSelector([selectAllTransactions], (items) => {
  const map = new Map<string, Transaction[]>();
  for (const item of items) {
    if (!item.holdingId) continue;
    const bucket = map.get(item.holdingId);
    if (bucket) bucket.push(item);
    else map.set(item.holdingId, [item]);
  }
  return map;
});

export const selectHoldingSummaries = createSelector(
  [selectHoldings, selectEntriesByHolding, (_state: RootState, today: string) => today],
  (holdings, byHolding, today): HoldingSummary[] =>
    holdings.map((holding) => summarizeHolding(holding, byHolding.get(holding.id) ?? [], today)),
);

/** The open holdings together: what went in, what it is worth, the gain and the mix. */
export const selectPortfolio = createSelector([selectHoldingSummaries], portfolio);

export const selectHoldingById = (state: RootState, id: string): Holding | undefined =>
  selectHoldings(state).find((holding) => holding.id === id);

/** Open holdings for the entry form's picker. */
export const selectOpenHoldings = createSelector([selectHoldings], (holdings) =>
  holdings.filter((holding) => !holding.closed),
);
