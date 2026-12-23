/**
 * The lock as a user meets it (lesson 36): the cover appears over the app,
 * the phone's prompt opens by itself, a pass removes the cover and the screen
 * underneath is still there. Only the biometrics SERVICE is mocked: Jest has
 * no fingerprint reader.
 */
import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from '@/components/Text';
import { renderWithProviders, seedStore } from '@/test-utils/render';
import { unlockWithDevice } from '@/services/biometrics';
import { appLockLoaded } from '../appLockSlice';
import { AppLockGate } from '../components/AppLockGate';

jest.mock('@/services/biometrics', () => ({
  unlockWithDevice: jest.fn(),
  isPrompting: () => false,
}));
const mockUnlock = unlockWithDevice as jest.MockedFunction<typeof unlockWithDevice>;

async function renderLocked() {
  const store = seedStore();
  store.dispatch(appLockLoaded(true));
  await renderWithProviders(
    <AppLockGate>
      <Text>Ledger underneath</Text>
    </AppLockGate>,
    store,
  );
  return store;
}

beforeEach(() => mockUnlock.mockReset());

describe('AppLockGate', () => {
  it('opens unlocked when the lock is off', async () => {
    await renderWithProviders(
      <AppLockGate>
        <Text>Ledger underneath</Text>
      </AppLockGate>,
    );
    expect(screen.queryByText('KaasuPlan is locked')).toBeNull();
    expect(mockUnlock).not.toHaveBeenCalled();
  });

  it('asks the phone at once and removes the cover on a pass, keeping the screen underneath', async () => {
    mockUnlock.mockResolvedValue('unlocked');
    const store = await renderLocked();
    expect(mockUnlock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Ledger underneath')).toBeTruthy();
    expect(screen.queryByText('KaasuPlan is locked')).toBeNull();
    expect(store.getState().appLock.locked).toBe(false);
  });

  it('stays locked after a cancel, and Unlock asks again', async () => {
    mockUnlock.mockResolvedValueOnce('cancelled').mockResolvedValueOnce('unlocked');
    await renderLocked();
    expect(await screen.findByText('KaasuPlan is locked')).toBeTruthy();
    await fireEvent.press(screen.getByText('Unlock'));
    expect(mockUnlock).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('KaasuPlan is locked')).toBeNull();
  });

  it('says so when the phone did not recognise the user', async () => {
    mockUnlock.mockResolvedValue('failed');
    await renderLocked();
    expect(await screen.findByText('Not recognised. Try again.')).toBeTruthy();
  });
});
