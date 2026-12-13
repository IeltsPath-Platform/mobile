import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { clampNote, createKeyedSaveQueue, createNoteAutosaver, type NoteStatus } from './note-model';
import { notesApi } from './notes-api';

// Shared by every mounted editor so a remount cannot POST a second note while the first create is running.
const saveQueue = createKeyedSaveQueue();

const noteKey = (senseId: string) => ['flashcards', 'notes', 'sense', senseId] as const;

/** Loads the note of one sense and autosaves edits with a debounce. */
export function useSenseNote(senseId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const stored = useQuery({
    queryKey: noteKey(senseId),
    queryFn: ({ signal }) => notesApi.getSenseNote(senseId, signal),
    enabled,
    staleTime: 60_000,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<NoteStatus>('idle');
  // The server's note id is adopted once; later saves keep the shared registry up to date.
  if (stored.data !== undefined) saveQueue.adoptId(senseId, stored.data?.id ?? null);

  const saver = useRef<ReturnType<typeof createNoteAutosaver> | null>(null);
  useEffect(() => {
    const instance = createNoteAutosaver({
      save: async (body) => {
        const id = await saveQueue.enqueue(senseId, (knownId) => notesApi.saveSenseNote(senseId, body, knownId));
        queryClient.setQueryData(noteKey(senseId), id ? { id, body: clampNote(body) } : null);
        void queryClient.invalidateQueries({ queryKey: ['flashcards', 'notebook'] });
      },
      onStatus: setStatus,
    });
    saver.current = instance;
    return () => { void instance.flush(); instance.dispose(); };
  }, [senseId, queryClient]);

  const body = draft ?? stored.data?.body ?? '';
  return {
    body,
    status,
    loading: enabled && stored.isPending,
    loadError: stored.isError ? stored.error : null,
    retry: () => void stored.refetch(),
    change: (text: string) => {
      const next = clampNote(text);
      setDraft(next);
      saver.current?.change(next);
    },
  };
}
