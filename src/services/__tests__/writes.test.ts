import { queued } from '../writes';

describe('queued', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('resolves as soon as the server acknowledges', async () => {
    await expect(queued(Promise.resolve('ok'))).resolves.toBeUndefined();
  });

  it('rejects when the write fails in time, so the form can show the error', async () => {
    await expect(queued(Promise.reject(new Error('permission-denied')))).rejects.toThrow('permission-denied');
  });

  it('resolves after the wait when the server never answers (offline: the write is queued)', async () => {
    const never = new Promise<void>(() => undefined);
    const done = jest.fn();
    void queued(never, 2500).then(done);

    await jest.advanceTimersByTimeAsync(2499);
    expect(done).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalled();
  });
});
