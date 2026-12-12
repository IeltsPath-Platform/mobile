import { describe, expect, it } from 'vitest';

import { cutShort } from '../src/features/games/rocket/cut-short';

const seen = { deadlineAt: '2026-12-12T10:00:20Z' };
const unanswered = { chosenOptionId: null };
const at = (serverTime: string, matchFinished = true) => ({ serverTime, matchFinished });

describe('cutShort', () => {
  it('drops an unanswered question the match closed early', () => {
    expect(cutShort(seen, unanswered, at('2026-12-12T10:00:05Z'))).toBe(true);
    expect(cutShort({ deadlineAt: null }, unanswered, at('2026-12-12T10:00:05Z'))).toBe(true);
  });

  it('keeps a question that timed out', () => {
    expect(cutShort(seen, unanswered, at('2026-12-12T10:00:21Z'))).toBe(false);
  });

  it('keeps an answered question and rounds of a running match', () => {
    expect(cutShort(seen, { chosenOptionId: 'a' }, at('2026-12-12T10:00:05Z'))).toBe(false);
    expect(cutShort(seen, unanswered, at('2026-12-12T10:00:05Z', false))).toBe(false);
  });
});
