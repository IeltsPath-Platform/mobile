import { describe, expect, it } from 'vitest';

import { formatRelativeDue, levelCountOptions, levelRouteParam, selectedLevelTotal, toggleLevel } from '@/src/features/flashcards/notebook/entry-helpers';

const now = new Date(2026, 11, 14, 15, 0, 0);
const daysFromNow = (days: number, hour = 9) => new Date(2026, 11, 14 + days, hour).toISOString();

describe('formatRelativeDue', () => {
  it('shows never-reviewed cards as unscheduled but due, matching the server dueNow count', () => {
    expect(formatRelativeDue(null, now)).toEqual({ text: 'Chưa ôn', isDue: true });
    expect(formatRelativeDue('not-a-date', now)).toEqual({ text: 'Chưa ôn', isDue: true });
  });
  it('treats times at or before now as due today and later times today as not yet due', () => {
    expect(formatRelativeDue(daysFromNow(0, 8), now)).toEqual({ text: 'Đến hạn hôm nay', isDue: true });
    expect(formatRelativeDue(daysFromNow(0, 22), now)).toEqual({ text: 'Ôn lúc 22:00', isDue: false });
    expect(formatRelativeDue(new Date(2026, 11, 14, 15, 0, 0).toISOString(), now).text).toBe('Đến hạn hôm nay');
  });
  it('counts calendar days ahead and overdue', () => {
    expect(formatRelativeDue(daysFromNow(3), now)).toEqual({ text: 'Còn 3 ngày', isDue: false });
    expect(formatRelativeDue(daysFromNow(1, 1), now).text).toBe('Còn 1 ngày');
    expect(formatRelativeDue(daysFromNow(-2), now)).toEqual({ text: 'Quá hạn 2 ngày', isDue: true });
  });
});

describe('level filter helpers', () => {
  const byLevel = { UNKNOWN: 4, FAMILIAR: 0, LEARNING: 7, MASTERED: 2 };
  it('maps summary counts in canonical order and defaults missing levels to 0', () => {
    expect(levelCountOptions(byLevel).map((o) => [o.value, o.count])).toEqual([['UNKNOWN', 4], ['FAMILIAR', 0], ['LEARNING', 7], ['MASTERED', 2]]);
    expect(levelCountOptions(undefined).every((o) => o.count === 0)).toBe(true);
    expect(levelCountOptions({ LEARNING: 3 } as never).find((o) => o.value === 'MASTERED')?.count).toBe(0);
  });
  it('toggles levels keeping canonical order', () => {
    expect(toggleLevel(['MASTERED'], 'UNKNOWN')).toEqual(['UNKNOWN', 'MASTERED']);
    expect(toggleLevel(['UNKNOWN', 'MASTERED'], 'UNKNOWN')).toEqual(['MASTERED']);
  });
  it('builds the comma-separated study param and selected total', () => {
    expect(levelRouteParam([])).toBeUndefined();
    expect(levelRouteParam(['LEARNING', 'UNKNOWN'])).toBe('UNKNOWN,LEARNING');
    expect(selectedLevelTotal(byLevel, ['UNKNOWN', 'LEARNING'])).toBe(11);
    expect(selectedLevelTotal(byLevel, [])).toBe(13);
  });
});
