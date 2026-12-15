import { summarizeProfile } from '../stats';

describe('summarizeProfile', () => {
  it('counts entries, accounts and open goals, and finds the oldest month', () => {
    const stats = summarizeProfile(
      [{ date: '2026-12-14' }, { date: '2026-11-02' }, { date: '2026-12-01' }],
      [{}, {}],
      [{ closed: false }, { closed: true }, { closed: false }],
    );
    expect(stats).toEqual({ transactions: 3, accounts: 2, activeGoals: 2, trackingSince: '2026-11' });
  });

  it('has no start month before the first entry', () => {
    expect(summarizeProfile([], [], []).trackingSince).toBeNull();
  });
});
