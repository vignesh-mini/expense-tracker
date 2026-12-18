import { queued, setLateWriteHandler } from '../writes';

describe('queued', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    setLateWriteHandler(null);
  });

  it('resolves as soon as the server acknowledges', async () => {
    await expect(queued(Promise.resolve('ok'))).resolves.toBeUndefined();
  });

  it('rejects when the write fails in time, so the form can show the error', async () => {
    const late = jest.fn();
    setLateWriteHandler(late);
    await expect(queued(Promise.reject(new Error('permission-denied')))).rejects.toThrow('permission-denied');
    expect(late).not.toHaveBeenCalled(); // the form got it; nobody else needs to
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

  it('hands a rejection that arrives after the wait to the late-write handler (audit L3)', async () => {
    const late = jest.fn();
    setLateWriteHandler(late);
    let fail: (error: unknown) => void = () => undefined;
    const write = new Promise<void>((_resolve, reject) => {
      fail = reject;
    });
    const done = jest.fn();
    void queued(write, 2500).then(done);

    await jest.advanceTimersByTimeAsync(2500);
    expect(done).toHaveBeenCalled(); // the form already moved on

    const error = new Error('permission-denied');
    fail(error);
    await jest.advanceTimersByTimeAsync(0); // let the rejection callback run
    expect(late).toHaveBeenCalledWith(error);
  });

  it('stays quiet when the server acknowledges after the wait', async () => {
    const late = jest.fn();
    setLateWriteHandler(late);
    let ack: () => void = () => undefined;
    const write = new Promise<void>((resolve) => {
      ack = resolve;
    });
    void queued(write, 2500);

    await jest.advanceTimersByTimeAsync(2500);
    ack();
    await jest.advanceTimersByTimeAsync(0);
    expect(late).not.toHaveBeenCalled();
  });
});
