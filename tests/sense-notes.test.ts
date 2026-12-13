import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/src/lib/api-client', () => ({ apiRequest: request }));

import { clampNote, createNoteAutosaver, noteAction, noteStatusLabel, type NoteStatus } from '@/src/features/flashcards/notes/note-model';
import { notesApi, parseSenseNote } from '@/src/features/flashcards/notes/notes-api';

beforeEach(() => { request.mockReset(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('note model', () => {
  it('limits notes to 300 characters', () => {
    expect(clampNote('a'.repeat(400))).toHaveLength(300);
  });
  it('chooses create, update, delete or skip', () => {
    expect(noteAction('hi', null)).toBe('create');
    expect(noteAction('hi', 'n1')).toBe('update');
    expect(noteAction('   ', 'n1')).toBe('delete');
    expect(noteAction('', null)).toBe('skip');
  });
  it('shows the character count when idle', () => {
    expect(noteStatusLabel('idle', 12)).toBe('12/300');
    expect(noteStatusLabel('saving', 12)).toBe('Đang lưu...');
    expect(noteStatusLabel('error', 12)).toBe('Không lưu được');
  });
});

describe('autosaver', () => {
  const setup = (save: (body: string) => Promise<void>) => {
    const statuses: NoteStatus[] = [];
    const saver = createNoteAutosaver({ save, onStatus: (status) => statuses.push(status) });
    return { saver, statuses };
  };

  it('saves only the latest text after the debounce', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { saver, statuses } = setup(save);
    saver.change('a');
    await vi.advanceTimersByTimeAsync(500);
    saver.change('ab');
    await vi.advanceTimersByTimeAsync(799);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('ab');
    expect(statuses).toEqual(['saving', 'saved']);
    await vi.advanceTimersByTimeAsync(2500);
    expect(statuses.at(-1)).toBe('idle');
  });

  it('never overlaps saves and saves text typed during a save afterwards', async () => {
    let release!: () => void;
    const save = vi.fn()
      .mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }))
      .mockResolvedValue(undefined);
    const { saver, statuses } = setup(save);
    saver.change('one');
    await vi.advanceTimersByTimeAsync(800);
    saver.change('two');
    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(save.mock.calls.map(([body]) => body)).toEqual(['one', 'two']);
    expect(statuses.filter((status) => status === 'saved')).toHaveLength(1);
  });

  it('reports an error and recovers on the next edit', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
    const { saver, statuses } = setup(save);
    saver.change('x');
    await vi.advanceTimersByTimeAsync(800);
    expect(statuses.at(-1)).toBe('error');
    saver.change('xy');
    await vi.advanceTimersByTimeAsync(800);
    expect(statuses.at(-1)).toBe('saved');
  });

  it('flush saves immediately and dispose cancels pending saves', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const { saver } = setup(save);
    saver.change('now');
    await saver.flush();
    expect(save).toHaveBeenCalledWith('now');
    saver.change('late');
    saver.dispose();
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('notes api', () => {
  it('reads the first note of a page and tolerates empty pages', () => {
    expect(parseSenseNote({ items: [{ id: 'n1', body: 'hi' }] })).toEqual({ id: 'n1', body: 'hi' });
    expect(parseSenseNote({ items: [] })).toBeNull();
    expect(parseSenseNote({})).toBeNull();
  });

  it('creates a note for the sense when none exists', async () => {
    request.mockResolvedValueOnce({ items: [] }).mockResolvedValueOnce({ id: 'new' });
    expect(await notesApi.saveSenseNote('sense 1', 'hello', null)).toBe('new');
    expect(request.mock.calls[0][0]).toBe('/api/learning-support/notes?sourceType=VOCABULARY_SENSE&sourceReferenceId=sense%201&size=1');
    expect(request.mock.calls[1][1]).toMatchObject({ method: 'POST', auth: true, body: { body: 'hello', sourceType: 'VOCABULARY_SENSE', sourceReferenceId: 'sense 1' } });
  });

  it('updates a known note, truncating to 300 characters', async () => {
    request.mockResolvedValueOnce({ id: 'n1' });
    expect(await notesApi.saveSenseNote('s', 'x'.repeat(500), 'n1')).toBe('n1');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toBe('/api/learning-support/notes/n1');
    expect(request.mock.calls[0][1].method).toBe('PUT');
    expect(request.mock.calls[0][1].body.body).toHaveLength(300);
  });

  it('deletes the note when the text is emptied and does nothing without a note', async () => {
    request.mockResolvedValueOnce(undefined);
    expect(await notesApi.saveSenseNote('s', '  ', 'n1')).toBeNull();
    expect(request.mock.calls[0][1].method).toBe('DELETE');
    request.mockReset();
    request.mockResolvedValueOnce({ items: [] });
    expect(await notesApi.saveSenseNote('s', '', null)).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
