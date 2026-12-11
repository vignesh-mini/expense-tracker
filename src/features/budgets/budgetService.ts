/**
 * Firestore access for the budget. The only file in this feature that imports
 * from 'firebase/firestore'.
 *
 * Data model:  users/{uid}/settings/budget      (ONE document with a FIXED id)
 *
 * A fixed id means no query: we read and write exactly one known path.
 * Compare with expenses, where Firestore generates the ids and we list the
 * whole collection. Both patterns are common; pick by how many you expect.
 */
import { doc, getDoc, setDoc, type DocumentData } from 'firebase/firestore';
import { getDb } from '@/services/firebase';
import { EMPTY_BUDGET, type Budget } from './types';

function budgetDoc(uid: string) {
  return doc(getDb(), 'users', uid, 'settings', 'budget');
}

/**
 * Defensive conversion: ignore non-numbers and zeros. Keys are not checked
 * against the category list here because custom categories (lesson 13) live
 * in another document; selectBudgetLines drops caps for unknown ids instead.
 */
function toBudget(data: DocumentData | undefined): Budget {
  if (!data) return EMPTY_BUDGET;

  const rawLimits = (data.categoryLimits ?? {}) as Record<string, unknown>;
  const categoryLimits: Budget['categoryLimits'] = {};
  for (const [id, value] of Object.entries(rawLimits)) {
    const limit = Number(value);
    if (Number.isFinite(limit) && limit > 0) categoryLimits[id] = limit;
  }

  const monthlyLimit = Number(data.monthlyLimit);
  return {
    monthlyLimit: Number.isFinite(monthlyLimit) && monthlyLimit > 0 ? monthlyLimit : null,
    categoryLimits,
  };
}

export async function fetchBudget(uid: string): Promise<Budget> {
  // getDoc does not throw for a missing document; `data()` is simply undefined.
  const snapshot = await getDoc(budgetDoc(uid));
  return toBudget(snapshot.data());
}

export async function saveBudget(uid: string, budget: Budget): Promise<Budget> {
  // setDoc CREATES the document when it is missing (updateDoc would throw).
  // We write the WHOLE budget without `{ merge: true }`, so a cap the user
  // cleared in the form really disappears instead of lingering from before.
  await setDoc(budgetDoc(uid), { ...budget, updatedAt: new Date().toISOString() });
  return budget;
}
