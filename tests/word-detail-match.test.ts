import { describe, expect, it } from 'vitest';

import { findWordIdByLemma } from '../src/features/practice/model/word-detail-match';

const items = [
  { id: 'a', lemma: 'environments' },
  { id: 'b', lemma: 'Environment' },
];

describe('findWordIdByLemma', () => {
  it('matches the lemma ignoring case, not near matches', () => {
    expect(findWordIdByLemma(items, 'environment')).toBe('b');
  });
  it('returns null when nothing matches or the lemma is blank', () => {
    expect(findWordIdByLemma(items, 'planet')).toBeNull();
    expect(findWordIdByLemma(items, '  ')).toBeNull();
  });
});
