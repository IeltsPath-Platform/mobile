import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/features/auth/auth-provider', () => ({ useAuth: () => ({ authEnabled: true, status: 'authenticated' }) }));
vi.mock('@/src/features/settings/study-settings-api', () => ({ studySettingsApi: { get: vi.fn() }, studySettingsQueryKey: ['study-settings'] }));
vi.mock('@/src/features/vocab/api', () => ({ vocabApi: {} }));
vi.mock('@/src/features/flashcards/notebook-api', () => ({ levels: {}, notebookApi: {} }));

import { nextPage } from '@/src/features/flashcards/queries';
import { toStudyCards } from '@/src/features/flashcards/use-due-study';
import type { Flashcard, PageResponse } from '@/src/features/vocab/api';

function card(change: Partial<Flashcard>): Flashcard {
  return {
    id: 'card-1',
    userId: 'user-1',
    sourceType: 'MANUAL',
    vocabularySenseId: null,
    sourceReferenceId: null,
    highlightedText: null,
    front: 'resilient',
    back: 'kiên cường',
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    leitnerBox: 1,
    nextReviewAt: null,
    lastReviewedAt: null,
    reviewCount: 0,
    ipa: null,
    pronunciationAudioReference: null,
    exampleSentence: null,
    ...change,
  } as Flashcard;
}

function page(items: number, pageNumber: number, total: number): PageResponse<number> {
  return { items: Array.from({ length: items }, (_, index) => index), page: pageNumber, size: 2, total };
}

describe('flashcard study queue', () => {
  it('only studies active cards', () => {
    const cards = toStudyCards([card({ id: 'a' }), card({ id: 'b', status: 'ARCHIVED' as Flashcard['status'] })]);
    expect(cards.map((studied) => studied.id)).toEqual(['a']);
  });

  it('puts the IPA, the meaning and the example on the back, skipping the empty parts', () => {
    const [full] = toStudyCards([card({ ipa: '/rɪˈzɪl.jənt/', exampleSentence: 'She is resilient.' })]);
    const [plain] = toStudyCards([card({})]);

    expect(full.back).toBe('/rɪˈzɪl.jənt/\n\nkiên cường\n\nShe is resilient.');
    expect(plain.back).toBe('kiên cường');
  });

  it('keeps the audio and the picture of the card', () => {
    const [studied] = toStudyCards([card({ pronunciationAudioReference: 'audio/1.mp3', imageUrl: 'https://img.test/1.jpg' })]);
    expect(studied).toMatchObject({ pronunciationAudioReference: 'audio/1.mp3', imageUrl: 'https://img.test/1.jpg' });
  });
});

describe('loading more pages of a list', () => {
  it('asks for the next page while fewer items than the total have been loaded', () => {
    const first = page(2, 0, 5);
    expect(nextPage(first, [first])).toBe(1);
  });

  it('stops when every item is loaded or a page comes back empty', () => {
    const first = page(2, 0, 3);
    const last = page(1, 1, 3);
    expect(nextPage(last, [first, last])).toBeUndefined();

    const empty = page(0, 2, 10);
    expect(nextPage(empty, [first, empty])).toBeFalsy();
  });
});

describe('review cards', () => {
  it('carry the bare meaning and the level used to choose the question type', () => {
    const [studied] = toStudyCards([card({ ipa: '/x/', leitnerBox: 3, reviewCount: 7 })]);
    expect(studied).toMatchObject({ meaning: 'kiên cường', leitnerBox: 3, reviewCount: 7 });
    expect(studied.back).toContain('/x/');
  });
});
