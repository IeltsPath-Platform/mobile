import { listAllDeckItems, vocabApi, type Flashcard, type FlashcardDeck } from '@/src/features/vocab/api';
import { emptyRow, rowFromCard, type EditorRow } from './editor-rows';
import { runLimited } from './run-limited';

export type LoadedDeck = { deck: FlashcardDeck; cards: Flashcard[]; rows: EditorRow[] };

/** Loads a deck and its full cards (deck items are only summaries; updating a card needs its source fields). */
export async function loadDeckForEdit(deckId: string, signal?: AbortSignal): Promise<LoadedDeck> {
  const [deck, items] = await Promise.all([vocabApi.getDeck(deckId, signal), listAllDeckItems(deckId, signal)]);
  const cards = await runLimited(items, 6, (item) => vocabApi.getCard(item.flashcardId, signal));
  const rows = cards.length ? cards.map((card, index) => rowFromCard(card, index)) : [emptyRow(), emptyRow()];
  return { deck, cards, rows };
}
