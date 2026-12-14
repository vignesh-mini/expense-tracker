/**
 * The one action every data slice listens to when the offline cache is read
 * back at launch (lesson 23). It lives in its own file so slices can import
 * it without importing the cache (and its AsyncStorage dependency).
 */
import { createAction } from '@reduxjs/toolkit';
import type { CachedData } from './cacheCodec';

export const cacheRestored = createAction<CachedData>('cache/restored');
