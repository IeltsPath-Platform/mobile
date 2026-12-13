import { describe, expect, it } from 'vitest';
import { cardSourceBadge, filterCardsByText, filterDecksByName, normalizeLibraryQuery } from '@/src/features/flashcards/library-filter';

describe('flashcard library filters', () => {
  const decks = [{ name: 'Từ vựng Environment' }, { name: 'Ngữ pháp cơ bản' }, { name: 'ENVIRONMENT essays' }];

  it('returns every deck when the query is blank', () => {
    expect(filterDecksByName(decks, '   ')).toHaveLength(3);
  });

  it('matches deck names ignoring case and surrounding spaces', () => {
    expect(filterDecksByName(decks, '  environment ').map((deck) => deck.name)).toEqual([
      'Từ vựng Environment',
      'ENVIRONMENT essays',
    ]);
  });

  it('matches Vietnamese deck names in lowercase form', () => {
    expect(filterDecksByName(decks, 'NGỮ PHÁP').map((deck) => deck.name)).toEqual(['Ngữ pháp cơ bản']);
  });

  it('filters cards by front or back text', () => {
    const cards = [
      { front: 'achieve', back: 'đạt được' },
      { front: 'environment', back: 'môi trường' },
      { front: 'climate', back: 'khí hậu' },
    ];
    expect(filterCardsByText(cards, 'môi').map((card) => card.front)).toEqual(['environment']);
    expect(filterCardsByText(cards, 'ACHIEVE').map((card) => card.front)).toEqual(['achieve']);
    expect(filterCardsByText(cards, 'zzz')).toEqual([]);
  });

  it('normalizes the query by trimming and lowercasing', () => {
    expect(normalizeLibraryQuery('  Hello ')).toBe('hello');
    expect(normalizeLibraryQuery('   ')).toBe('');
  });

  it('labels dictionary and manual cards and hides other sources', () => {
    expect(cardSourceBadge('VOCABULARY_SENSE')).toBe('Từ điển');
    expect(cardSourceBadge('MANUAL')).toBe('Tự tạo');
    expect(cardSourceBadge('HIGHLIGHT')).toBeNull();
    expect(cardSourceBadge('PRACTICE_QUESTION')).toBeNull();
  });
});
