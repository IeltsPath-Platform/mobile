import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/src/features/auth/auth-provider', () => ({ useAuth: () => ({ authEnabled: true, status: 'authenticated' }) }));
vi.mock('@/src/features/settings/study-settings-api', () => ({ studySettingsApi: { get: vi.fn() }, studySettingsQueryKey: ['study-settings'] }));
const getCard = vi.fn();
vi.mock('@/src/features/vocab/api', () => ({ vocabApi: { getCard: (...args: unknown[]) => getCard(...args) } }));
const entries = vi.fn();
vi.mock('@/src/features/flashcards/notebook-api', () => ({
  levels: { UNKNOWN: 'Chưa nhớ', FAMILIAR: 'Đã gặp', LEARNING: 'Đang học', MASTERED: 'Đã thuộc' },
  notebookApi: { entries: (...args: unknown[]) => entries(...args) },
}));

import { hintText, maxHintLetters } from '@/src/features/flashcards/quiz/answer';
import { buildFillBlank, reviewKindFor } from '@/src/features/flashcards/quiz/questions';
import { recordOutcome, summarizeReview, type ReviewOutcome } from '@/src/features/flashcards/quiz/summary';
import { loadScopedCards, parseStudyScope, scopeSubtitle } from '@/src/features/flashcards/use-due-study';

function entry(id: string, lemma: string, level = 'LEARNING') {
  return {
    flashcardId: id, vocabularySenseId: `s-${id}`, vocabularyItemId: `i-${id}`, lemma, ipa: null,
    pronunciationAudioReference: null, partOfSpeech: null, vietnameseMeaning: `nghĩa ${lemma}`, englishDefinition: null,
    exampleSentence: null, imageUrl: null, level, leitnerBox: 2, reviewCount: 3, lastReviewedAt: null, nextReviewAt: null,
    createdAt: '2026-12-01T00:00:00Z', note: null, cefrLevel: null, topicName: null,
  };
}

describe('study scope', () => {
  it('reads comma-separated levels and ignores unknown ones', () => {
    expect(parseStudyScope({ level: 'learning, familiar,bogus,LEARNING' })).toEqual({ levels: ['LEARNING', 'FAMILIAR'] });
    expect(parseStudyScope({ level: 'bogus' })).toBeNull();
    expect(parseStudyScope({})).toBeNull();
  });

  it('prefers a single word over levels', () => {
    expect(parseStudyScope({ level: 'LEARNING', flashcardId: 'c1' })).toEqual({ flashcardId: 'c1' });
  });

  it('describes the scope in the header', () => {
    expect(scopeSubtitle({ levels: ['LEARNING'] }, 5)).toBe('Ôn 5 từ mức Đang học');
    expect(scopeSubtitle({ flashcardId: 'c1' }, 1, 'environment')).toBe('Ôn từ: environment');
    expect(scopeSubtitle(null, 3)).toBeNull();
  });
});

describe('loading scoped cards', () => {
  beforeEach(() => {
    entries.mockReset();
    getCard.mockReset();
  });

  it('queries all selected levels in one request and maps flashcard ids', async () => {
    entries.mockResolvedValueOnce({
      items: [entry('a', 'alpha'), entry('b', 'beta'), entry('c', 'gamma')],
      page: 0, size: 30, total: 3,
    });
    const cards = await loadScopedCards({ levels: ['LEARNING', 'FAMILIAR'] });
    expect(cards.map((card) => card.id)).toEqual(['a', 'b', 'c']);
    expect(cards[0]).toMatchObject({ front: 'alpha', meaning: 'nghĩa alpha', leitnerBox: 2, reviewCount: 3 });
    expect(entries).toHaveBeenCalledTimes(1);
    expect(entries.mock.calls[0][0]).toMatchObject({ level: ['LEARNING', 'FAMILIAR'] });
  });

  it('stops at the 200-card cap across all levels', async () => {
    const page = (start: number) => Array.from({ length: 30 }, (_, index) => entry(`card-${start + index}`, `word${start + index}`));
    entries.mockImplementation(async (_filters: unknown, pageIndex: number) => ({
      items: page(pageIndex * 30), page: pageIndex, size: 30, total: 1000,
    }));
    const cards = await loadScopedCards({ levels: ['UNKNOWN', 'MASTERED'] });
    expect(cards).toHaveLength(200);
    expect(entries.mock.calls.length).toBeLessThanOrEqual(7);
  });

  it('keeps paging until the level is exhausted', async () => {
    entries
      .mockResolvedValueOnce({ items: [entry('a', 'alpha')], page: 0, size: 1, total: 2 })
      .mockResolvedValueOnce({ items: [entry('b', 'beta')], page: 1, size: 1, total: 2 });
    const cards = await loadScopedCards({ levels: ['LEARNING'] });
    expect(cards.map((card) => card.id)).toEqual(['a', 'b']);
  });

  it('loads a single word even when it is not due', async () => {
    getCard.mockResolvedValue({
      id: 'c1', front: 'environment', back: 'môi trường', status: 'ACTIVE', ipa: null, exampleSentence: null,
      pronunciationAudioReference: null, leitnerBox: 5, reviewCount: 9,
    });
    const cards = await loadScopedCards({ flashcardId: 'c1' });
    expect(cards).toHaveLength(1);
    expect(cards[0].front).toBe('environment');
    expect(entries).not.toHaveBeenCalled();
  });
});

describe('fill in the blank', () => {
  it('blanks the term case-insensitively', () => {
    const blank = buildFillBlank('Pollution harms the Environment.', 'environment');
    expect(blank).toEqual({ masked: 'Pollution harms the _____.', token: 'Environment', accepted: ['Environment'] });
  });

  it('blanks simple inflections and accepts both forms', () => {
    const blank = buildFillBlank('She created a plan.', 'create');
    expect(blank?.masked).toBe('She _____ a plan.');
    expect(blank?.accepted).toEqual(['created', 'create']);
    expect(buildFillBlank('Many studies agree.', 'study')?.token).toBe('studies');
  });

  it('blanks a multi-word term as a phrase', () => {
    expect(buildFillBlank('We must look forward to it.', 'look forward')?.masked).toBe('We must _____ to it.');
  });

  it('returns null when the example lacks the term', () => {
    expect(buildFillBlank('Nothing to see here.', 'environment')).toBeNull();
    expect(buildFillBlank(null, 'environment')).toBeNull();
    expect(buildFillBlank('', 'environment')).toBeNull();
  });

  it('alternates with the existing types from box 2 up and never replaces the flip', () => {
    expect(reviewKindFor({ leitnerBox: 2, reviewCount: 3 }, true, true)).toBe('fill');
    expect(reviewKindFor({ leitnerBox: 2, reviewCount: 2 }, true, true)).toBe('choice');
    expect(reviewKindFor({ leitnerBox: 5, reviewCount: 7 }, false, true)).toBe('fill');
    expect(reviewKindFor({ leitnerBox: 5, reviewCount: 8 }, false, true)).toBe('typed');
    expect(reviewKindFor({ leitnerBox: 1, reviewCount: 3 }, true, true)).toBe('flip');
    expect(reviewKindFor({ leitnerBox: 2, reviewCount: 3 }, true, false)).toBe('choice');
  });
});

describe('typing hint', () => {
  it('reveals the first letter, then one more per tap', () => {
    expect(hintText('environment', 1)).toBe('e _ _ _ _ _ _ _ _ _ _');
    expect(hintText('environment', 3)).toBe('e n v _ _ _ _ _ _ _ _');
  });

  it('keeps spaces visible and counts only letters', () => {
    expect(hintText('look up', 2)).toBe('l o _ _   _ _');
    expect(maxHintLetters('look up')).toBe(6);
  });
});

describe('review summary', () => {
  const a = { id: 'a', front: 'alpha' };
  const b = { id: 'b', front: 'beta' };
  const c = { id: 'c', front: 'gamma' };

  it('computes accuracy and lists missed words', () => {
    let outcomes: ReviewOutcome<typeof a>[] = [];
    outcomes = recordOutcome(outcomes, a, true);
    outcomes = recordOutcome(outcomes, b, false);
    outcomes = recordOutcome(outcomes, c, true);
    expect(summarizeReview(outcomes)).toEqual({ total: 3, correct: 2, percent: 67, missed: [b] });
  });

  it('keeps the first attempt when a missed card is asked again', () => {
    let outcomes: ReviewOutcome<typeof a>[] = recordOutcome([], b, false);
    outcomes = recordOutcome(outcomes, b, true);
    expect(summarizeReview(outcomes)).toMatchObject({ total: 1, correct: 0, percent: 0, missed: [b] });
  });

  it('handles an empty session', () => {
    expect(summarizeReview([])).toEqual({ total: 0, correct: 0, percent: 0, missed: [] });
  });
});
