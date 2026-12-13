import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { notebookApi, type NotebookEntry, type UnderstandingLevel } from '@/src/features/flashcards/notebook-api';
import { invalidateFlashcards, useFlashcardAccess } from '@/src/features/flashcards/queries';
import { createRequestId } from '@/src/lib/request-id';

import type { WordDetail } from '../../detail-api';

/** Notebook state of the senses of one word: which are saved, their level, and the save / level actions. */
export function useWordNotebook(word: WordDetail) {
  const client = useQueryClient();
  const enabled = useFlashcardAccess();
  const senseIds = word.senses.map((sense) => sense.id);
  const [levels, setLevels] = useState<Record<string, UnderstandingLevel>>({});
  const [error, setError] = useState<string | null>(null);

  const saved = useQuery({
    queryKey: ['flashcards', 'notebook', 'saved', senseIds],
    queryFn: ({ signal }) => notebookApi.saved(senseIds, signal),
    enabled: enabled && senseIds.length > 0,
    staleTime: 60_000,
  });
  const hasSaved = (saved.data?.length ?? 0) > 0;
  const entries = useQuery({
    queryKey: ['flashcards', 'notebook', 'word-entries', word.lemma, saved.data],
    queryFn: async ({ signal }) => (await notebookApi.entries({ q: word.lemma }, 0, signal)).items,
    enabled: enabled && hasSaved,
    staleTime: 60_000,
  });
  const entryBySense = new Map<string, NotebookEntry>((entries.data ?? []).map((entry) => [entry.vocabularySenseId, entry]));

  const add = useMutation({
    mutationFn: notebookApi.add,
    onSuccess: () => invalidateFlashcards(client),
    onError: (cause) => setError(cause.message),
  });

  const setLevel = useMutation({
    mutationFn: async ({ senseId, level }: { senseId: string; level: UnderstandingLevel }) => {
      const entry = entryBySense.get(senseId) ?? await notebookApi.add(senseId);
      await notebookApi.setLevel(entry.flashcardId, level, createRequestId());
    },
    onMutate: ({ senseId, level }) => {
      setError(null);
      setLevels((current) => ({ ...current, [senseId]: level }));
    },
    onError: (cause, { senseId }) => {
      setLevels(({ [senseId]: _dropped, ...rest }) => rest);
      setError(cause.message);
    },
    onSettled: () => invalidateFlashcards(client),
  });

  return {
    enabled,
    ready: saved.isSuccess,
    savedError: saved.isError,
    retrySaved: () => { void saved.refetch(); },
    isSaved: (senseId: string) => saved.data?.includes(senseId) ?? false,
    levelOf: (senseId: string): UnderstandingLevel | null => levels[senseId] ?? entryBySense.get(senseId)?.level ?? null,
    save: (senseId: string) => { setError(null); add.mutate(senseId); },
    saving: (senseId: string) => add.isPending && add.variables === senseId,
    selectLevel: (senseId: string, level: UnderstandingLevel) => setLevel.mutate({ senseId, level }),
    levelBusy: setLevel.isPending,
    error,
  };
}
