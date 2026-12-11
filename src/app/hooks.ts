/**
 * Pre-typed versions of the React-Redux hooks.
 *
 * Plain `useSelector` has no idea what your state looks like, so you would
 * write `useSelector((state: RootState) => ...)` in every component. Plain
 * `useDispatch` does not know about thunks, so `dispatch(fetchExpenses())`
 * would be a type error.
 *
 * Create these ONCE and import them everywhere instead of the raw hooks.
 */
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
