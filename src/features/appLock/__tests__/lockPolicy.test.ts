import reducer, { appLocked, appLockLoaded, appLockSet, appUnlocked } from '../appLockSlice';
import { LOCK_AFTER_MS, shouldLockOnReturn } from '../lockPolicy';
import { signIn } from '@/features/auth/authSlice';

describe('shouldLockOnReturn', () => {
  const now = 1_000_000;

  it('locks after the grace period, not inside it', () => {
    expect(shouldLockOnReturn({ enabled: true, backgroundedAt: now - LOCK_AFTER_MS, now })).toBe(true);
    expect(shouldLockOnReturn({ enabled: true, backgroundedAt: now - LOCK_AFTER_MS + 1, now })).toBe(false);
  });

  it('never locks when the lock is off or the app never left', () => {
    expect(shouldLockOnReturn({ enabled: false, backgroundedAt: now - 10 * LOCK_AFTER_MS, now })).toBe(false);
    expect(shouldLockOnReturn({ enabled: true, backgroundedAt: null, now })).toBe(false);
  });
});

describe('appLockSlice', () => {
  const initial = reducer(undefined, { type: 'init' });

  it('starts locked when the saved switch is on', () => {
    expect(reducer(initial, appLockLoaded(true))).toEqual({ enabled: true, locked: true });
    expect(reducer(initial, appLockLoaded(false))).toEqual({ enabled: false, locked: false });
  });

  it('only locks while enabled', () => {
    expect(reducer(initial, appLocked()).locked).toBe(false);
    const on = reducer(initial, appLockSet(true));
    expect(reducer(on, appLocked()).locked).toBe(true);
    expect(reducer(reducer(on, appLocked()), appUnlocked()).locked).toBe(false);
  });

  it('a password sign-in unlocks, since the user just proved who they are', () => {
    const locked = reducer(initial, appLockLoaded(true));
    const user = { uid: 'u1', email: 'a@b.c', displayName: null, emailVerified: true, createdAt: null };
    const signedIn = reducer(locked, signIn.fulfilled(user, 'req', { email: 'a@b.c', password: 'x' }));
    expect(signedIn).toEqual({ enabled: true, locked: false });
  });
});
