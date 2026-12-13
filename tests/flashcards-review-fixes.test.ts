import { describe, expect, it, vi } from 'vitest';

import { ratingForAnswer, shouldSubmitReview } from '@/src/features/flashcards/quiz/answer';
import { buildFillBlank } from '@/src/features/flashcards/quiz/questions';
import { createKeyedSaveQueue, createNoteAutosaver } from '@/src/features/flashcards/notes/note-model';

describe('autosaver dispose', () => {
  it('still saves the text typed during a running save when flushed and disposed', async () => {
    vi.useFakeTimers();
    const saved: string[] = [];
    let release!: () => void;
    const save = vi.fn(async (body: string) => {
      saved.push(body);
      if (saved.length === 1) await new Promise<void>((resolve) => { release = resolve; });
    });
    const saver = createNoteAutosaver({ save, onStatus: () => undefined });
    saver.change('a');
    await vi.advanceTimersByTimeAsync(800);
    saver.change('ab');
    void saver.flush();
    saver.dispose();
    await Promise.resolve();
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).toEqual(['a', 'ab']);
    vi.useRealTimers();
  });
});

describe('keyed save queue', () => {
  it('runs saves of one key in order and reuses the id learned by the first create', async () => {
    const queue = createKeyedSaveQueue();
    const seen: (string | null)[] = [];
    let release!: () => void;
    const first = queue.enqueue('s', async (id) => {
      seen.push(id);
      await new Promise<void>((resolve) => { release = resolve; });
      return 'n1';
    });
    const second = queue.enqueue('s', async (id) => { seen.push(id); return id; });
    await new Promise((resolve) => setImmediate(resolve));
    release();
    await Promise.all([first, second]);
    expect(seen).toEqual([null, 'n1']);
  });
  it('adopts a stored id only once', () => {
    const queue = createKeyedSaveQueue();
    queue.adoptId('s', 'n1');
    queue.adoptId('s', null);
    expect(queue.knownId('s')).toBe('n1');
  });
});

describe('review grading', () => {
  it('grades a hinted correct answer as missed', () => {
    expect(ratingForAnswer(true, false)).toBe('good');
    expect(ratingForAnswer(true, true)).toBe('again');
    expect(ratingForAnswer(false, false)).toBe('again');
  });
  it('submits only the first attempt of a card', () => {
    const sent = new Set<string>(['a']);
    expect(shouldSubmitReview(sent, 'a')).toBe(false);
    expect(shouldSubmitReview(sent, 'b')).toBe(true);
  });
});

describe('fill blank whole-word match', () => {
  it('does not blank a longer word that starts with the term', () => {
    expect(buildFillBlank('Be careful with the car.', 'car')?.token).toBe('car');
    expect(buildFillBlank('Be careful today.', 'car')).toBeNull();
  });
  it('accepts inflections but not unrelated words', () => {
    expect(buildFillBlank('She studied hard.', 'study')?.token).toBe('studied');
    expect(buildFillBlank('She studies hard.', 'study')?.token).toBe('studies');
    expect(buildFillBlank('The student left.', 'study')).toBeNull();
  });
});
