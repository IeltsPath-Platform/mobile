import type { Flashcard, FlashcardDeck, FlashcardSourceType } from '@/src/features/vocab/api';

/** Trim and lowercase a search box value; an empty result means "no filter". */
export function normalizeLibraryQuery(query: string): string {
  return query.trim().toLocaleLowerCase('vi');
}

/** Decks whose name contains the query (case and accent-insensitive enough for Vietnamese names by lowercasing). */
export function filterDecksByName<T extends Pick<FlashcardDeck, 'name'>>(decks: readonly T[], query: string): T[] {
  const needle = normalizeLibraryQuery(query);
  if (!needle) return [...decks];
  return decks.filter((deck) => deck.name.toLocaleLowerCase('vi').includes(needle));
}

/** Cards whose front or back contains the query. */
export function filterCardsByText<T extends Pick<Flashcard, 'front' | 'back'>>(cards: readonly T[], query: string): T[] {
  const needle = normalizeLibraryQuery(query);
  if (!needle) return [...cards];
  return cards.filter(
    (card) => card.front.toLocaleLowerCase('vi').includes(needle) || card.back.toLocaleLowerCase('vi').includes(needle),
  );
}

/** Short label shown on a card row to say where the card came from; null when no badge is useful. */
export function cardSourceBadge(sourceType: FlashcardSourceType): string | null {
  if (sourceType === 'VOCABULARY_SENSE') return 'Từ điển';
  if (sourceType === 'MANUAL') return 'Tự tạo';
  return null;
}
