import { describe, expect, it } from 'vitest';

import { formatSessionTime, sessionActivityText } from '@/src/features/profile/session-view';

describe('sessionActivityText', () => {
  it('calls the device in hand active instead of showing a time that is only renewed hourly', () => {
    expect(sessionActivityText({ current: true, startedAt: '2026-12-12T01:00:00', lastUsedAt: '2026-12-12T02:00:00' })).toBe('Đang hoạt động');
  });

  it('shows when another device was last used, or when it signed in if it never was', () => {
    expect(sessionActivityText({ current: false, startedAt: '2026-12-12T01:00:00', lastUsedAt: '2026-12-12T02:00:00' }))
      .toBe(`Hoạt động gần nhất ${formatSessionTime('2026-12-12T02:00:00')}`);
    expect(sessionActivityText({ current: false, startedAt: '2026-12-12T01:00:00', lastUsedAt: null }))
      .toBe(`Hoạt động gần nhất ${formatSessionTime('2026-12-12T01:00:00')}`);
  });
});
