import { z } from 'zod';

import { apiRequest } from '@/src/lib/api-client';

import { clampNote, noteAction } from './note-model';

const base = '/api/learning-support/notes';
const noteSchema = z.object({ id: z.string(), body: z.string().nullish() });
const pageSchema = z.object({ items: z.array(noteSchema).nullish() });

export type SenseNote = { id: string; body: string };

export const parseSenseNote = (raw: unknown): SenseNote | null => {
  const first = pageSchema.parse(raw).items?.[0];
  return first ? { id: first.id, body: first.body ?? '' } : null;
};

/** Personal note of one vocabulary sense (sourceType VOCABULARY_SENSE), shared with the web notebook. */
export const notesApi = {
  getSenseNote: async (senseId: string, signal?: AbortSignal) =>
    parseSenseNote(await apiRequest<unknown>(
      `${base}?sourceType=VOCABULARY_SENSE&sourceReferenceId=${encodeURIComponent(senseId)}&size=1`,
      { auth: true, signal },
    )),

  /** Creates, updates or deletes (empty text) the note; returns the note id, or null when none remains. */
  saveSenseNote: async (senseId: string, body: string, knownNoteId: string | null): Promise<string | null> => {
    const text = clampNote(body);
    const noteId = knownNoteId ?? (await notesApi.getSenseNote(senseId))?.id ?? null;
    const action = noteAction(text, noteId);
    if (action === 'skip') return null;
    if (action === 'delete') {
      await apiRequest<void>(`${base}/${encodeURIComponent(noteId!)}`, { method: 'DELETE', auth: true });
      return null;
    }
    if (action === 'update') {
      await apiRequest<unknown>(`${base}/${encodeURIComponent(noteId!)}`, {
        method: 'PUT', auth: true, body: { title: 'Vocabulary Note', body: text, status: 'ACTIVE' },
      });
      return noteId;
    }
    const created = noteSchema.parse(await apiRequest<unknown>(base, {
      method: 'POST', auth: true,
      body: { title: 'Vocabulary Note', body: text, sourceType: 'VOCABULARY_SENSE', sourceReferenceId: senseId },
    }));
    return created.id;
  },
};
