import { describe, expect, it } from 'vitest';

import { dateText, dateTimeText } from '@/src/lib/dates';
import { createRequestId } from '@/src/lib/request-id';

// Local times, so the result is the same in any time zone the tests run in.
const evening = new Date(2026, 10, 6, 21, 30).toISOString();

describe('dates as Vietnamese learners read them', () => {
  it('writes the day before the month', () => {
    expect(dateText(evening)).toBe('6/11/2026');
  });

  it('writes the 24-hour time before the date', () => {
    expect(dateTimeText(evening)).toBe('21:30, 6/11/2026');
    expect(dateTimeText(new Date(2026, 0, 2, 7, 5).toISOString())).toBe('07:05, 2/1/2026');
  });

  it('shows nothing for a missing or broken date instead of "Invalid Date"', () => {
    for (const value of [null, undefined, '', 'not-a-date']) {
      expect(dateText(value)).toBe('');
      expect(dateTimeText(value)).toBe('');
    }
  });
});

describe('request ids for idempotent actions', () => {
  it('are version 4 UUIDs, which the backend accepts', () => {
    for (let index = 0; index < 50; index += 1) {
      expect(createRequestId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it('do not repeat', () => {
    const ids = new Set(Array.from({ length: 1_000 }, createRequestId));
    expect(ids.size).toBe(1_000);
  });
});
