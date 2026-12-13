import { useQuery } from '@tanstack/react-query';

import { listAllDeckItems, vocabApi, type DeckItem } from '@/src/features/vocab/api';

import { useFlashcardAccess } from '../queries';
import type { QuizCard } from './questions';

/** Active cards of a deck as quiz cards; cards without a term or a meaning cannot be asked. */
export function toQuizCards(items: readonly DeckItem[]): QuizCard[] {
  return items
    .filter((item) => item.status === 'ACTIVE' && item.front.trim() && item.back.trim())
    .map((item) => ({ id: item.flashcardId, front: item.front, back: item.back, imageUrl: item.imageUrl }));
}

/** Loads a deck and every card in it for Learn and Test mode. */
export function useDeckQuizCards(deckId: string | undefined) {
  const access = useFlashcardAccess();
  const enabled = access && Boolean(deckId);
  const deck = useQuery({
    queryKey: ['flashcards', 'deck', deckId],
    queryFn: ({ signal }) => vocabApi.getDeck(deckId as string, signal),
    enabled,
  });
  const cards = useQuery({
    queryKey: ['flashcards', 'deck', deckId, 'quiz-cards'],
    queryFn: async ({ signal }) => toQuizCards(await listAllDeckItems(deckId as string, signal)),
    enabled,
    // A session reshuffles its own copy; always start from the deck as it is now.
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  return { access, deck, cards };
}
