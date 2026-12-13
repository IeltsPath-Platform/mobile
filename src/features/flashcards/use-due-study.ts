import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { vocabApi, type Flashcard } from '@/src/features/vocab/api';
import { createRequestId } from '@/src/lib/request-id';
import { levels, notebookApi, type NotebookEntry, type UnderstandingLevel } from './notebook-api';
import { invalidateFlashcards, useFlashcardAccess } from './queries';
import type { ReviewCard } from './components/study-session';

/** Due cards as review cards; `leitnerBox` and `reviewCount` pick the question type (see reviewKindFor). */
export function toStudyCards(items: Flashcard[]): ReviewCard[] {
  return items
    .filter((card) => card.status === 'ACTIVE')
    .map((card) => ({
      id: card.id,
      front: card.front,
      back: [card.ipa, card.back, card.exampleSentence]
        .filter(Boolean)
        .join('\n\n'),
      pronunciationAudioReference: card.pronunciationAudioReference,
      imageUrl: card.imageUrl,
      meaning: card.back,
      example: card.exampleSentence,
      leitnerBox: card.leitnerBox,
      reviewCount: card.reviewCount,
    }));
}

/** A notebook entry as a review card; its id is the flashcard id the review endpoint takes. */
export function entryToStudyCard(entry: NotebookEntry): ReviewCard {
  const meaning = entry.vietnameseMeaning || entry.englishDefinition || '';
  return {
    id: entry.flashcardId,
    front: entry.lemma,
    back: [entry.ipa, meaning, entry.exampleSentence].filter(Boolean).join('\n\n'),
    pronunciationAudioReference: entry.pronunciationAudioReference,
    imageUrl: entry.imageUrl,
    meaning,
    example: entry.exampleSentence,
    leitnerBox: entry.leitnerBox,
    reviewCount: entry.reviewCount,
  };
}

/** What the study screen was opened for. `null` means the plain due queue. */
export type StudyScope = { levels: UnderstandingLevel[] } | { flashcardId: string };

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value)?.trim();

/** Reads the route params `level` (comma-separated understanding levels) and `flashcardId`. A single word wins over levels. */
export function parseStudyScope(params: { level?: Param; flashcardId?: Param }): StudyScope | null {
  const flashcardId = first(params.flashcardId);
  if (flashcardId) return { flashcardId };
  const parsed = (first(params.level) ?? '')
    .split(',')
    .map((part) => part.trim().toUpperCase())
    .filter((part): part is UnderstandingLevel => part in levels);
  const unique = [...new Set(parsed)];
  return unique.length ? { levels: unique } : null;
}

/** "Ôn 5 từ mức Đang học" / "Ôn từ: environment"; null when there is no scope. */
export function scopeSubtitle(scope: StudyScope | null, count: number, word?: string): string | null {
  if (!scope) return null;
  if ('flashcardId' in scope) return `Ôn từ: ${word ?? '…'}`;
  const names = scope.levels.map((level) => levels[level]).join(', ');
  return `Ôn ${count} từ mức ${names}`;
}

const MAX_SCOPED_CARDS = 200;
const MAX_PAGES = 7;

/**
 * Loads the cards for a scope even when they are not due, as the web notebook does. The entries endpoint
 * accepts repeated `level` params, so one paged query covers every selected level; the loop stops at
 * MAX_SCOPED_CARDS cards in total or when the server has no more pages.
 */
export async function loadScopedCards(scope: StudyScope, signal?: AbortSignal): Promise<ReviewCard[]> {
  if ('flashcardId' in scope) return toStudyCards([await vocabApi.getCard(scope.flashcardId, signal)]);
  const cards: ReviewCard[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < MAX_PAGES && cards.length < MAX_SCOPED_CARDS; page++) {
    const response = await notebookApi.entries({ level: scope.levels, sort: 'WEAKEST' }, page, signal);
    for (const entry of response.items) {
      if (cards.length >= MAX_SCOPED_CARDS) break;
      if (seen.has(entry.flashcardId)) continue;
      seen.add(entry.flashcardId);
      cards.push(entryToStudyCard(entry));
    }
    if (!response.items.length || (page + 1) * response.size >= response.total) break;
  }
  return cards;
}

/** `skip` turns the due query off when the screen reviews a scope instead. */
export function useDueStudy(deckId?: string, options: { skip?: boolean } = {}) {
  const access = useFlashcardAccess();
  const enabled = access && !options.skip;
  const client = useQueryClient();
  const [sessionId] = useState(createRequestId);
  const key = ['flashcards', 'due', deckId ?? 'all'];
  const due = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => vocabApi.dueCards(deckId, 0, 50, signal),
    enabled,
    staleTime: 0,
    // The due queue changes with every review; never replay a cached list.
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Also refresh when leaving through the header or iOS back gesture.
  useEffect(
    () => () => {
      void invalidateFlashcards(client);
    },
    [client],
  );

  const review = async (
    cardId: string,
    correct: boolean,
    requestId: string,
  ) => {
    await vocabApi.reviewCard(cardId, correct, requestId, sessionId);
    await Promise.all([
      client.invalidateQueries({
        queryKey: ['flashcards'],
        refetchType: 'none',
      }),
      client.invalidateQueries({
        queryKey: ['vocab', 'achievements'],
        refetchType: 'none',
      }),
    ]);
  };
  const loadMore = async () => {
    // Reviewed cards leave the due queue: requesting page 1 would skip cards.
    const response = await vocabApi.dueCards(deckId, 0, 50);
    client.setQueryData(key, response);
    return toStudyCards(response.items);
  };
  return { due, review, loadMore, enabled: access };
}

/** The cards of a level or single-word scope; disabled when `scope` is null. */
export function useScopedStudy(scope: StudyScope | null) {
  const access = useFlashcardAccess();
  const scopeKey = scope ? ('flashcardId' in scope ? scope.flashcardId : scope.levels.join(',')) : '';
  return useQuery({
    queryKey: ['flashcards', 'scoped-study', scopeKey],
    queryFn: ({ signal }) => loadScopedCards(scope as StudyScope, signal),
    enabled: access && scope !== null,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
