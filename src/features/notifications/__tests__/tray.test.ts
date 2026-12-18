import { mergeNotifications } from '../tray';
import type { AppNotification } from '../types';

function note(id: string, createdAt: string, read = false): AppNotification {
  return { id, title: id, body: '', tone: 'info', createdAt, read };
}

describe('mergeNotifications', () => {
  it('keeps a notification raised before the stored tray finished loading', () => {
    const early = note('early', '2026-12-18T09:00:05.000Z');
    const stored = [note('old', '2026-12-17T09:00:00.000Z'), note('older', '2026-12-16T09:00:00.000Z')];
    expect(mergeNotifications([early], stored).map((item) => item.id)).toEqual(['early', 'old', 'older']);
  });

  it('dedupes by id and lets the in-memory copy win', () => {
    const inStore = note('a', '2026-12-18T09:00:00.000Z', true);
    const onDisk = note('a', '2026-12-18T09:00:00.000Z', false);
    const merged = mergeNotifications([inStore], [onDisk]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.read).toBe(true);
  });

  it('sorts newest first and applies the cap', () => {
    const stored = [note('n1', '2026-12-18T10:00:00.000Z'), note('n3', '2026-12-18T12:00:00.000Z')];
    const current = [note('n2', '2026-12-18T11:00:00.000Z')];
    expect(mergeNotifications(current, stored, 2).map((item) => item.id)).toEqual(['n3', 'n2']);
  });
});
