import { describe, expect, it } from 'vitest';

import type { CurrentWord } from '../src/features/games/types';
import { timedOutReview } from '../src/features/games/wordly-timeout';

const deadline = Date.parse('2026-12-11T13:13:40Z');
const word = (patch: Partial<CurrentWord> = {}): CurrentWord => ({
  playerWordId: 'word-4', wordNumber: 4, wordLimit: 5, meaning: 'vết cắt sâu', columns: 4, maxAttempts: 5, attemptsUsed: 0,
  timeEnabled: true, deadlineAt: new Date(deadline).toISOString(), wordStatus: 'ACTIVE',
  player: { status: 'ACTIVE', livesRemaining: 5, totalScore: 450, currentStreak: 3, bestStreak: 3 },
  guesses: [], keyboard: {}, hint: null, ...patch,
});

describe('a Wordly word closed by the clock', () => {
  it('is listed as a wrong answer in the review', () => {
    expect(timedOutReview(word(), false, deadline + 700)).toEqual({ id: 'word-4', meaning: 'vết cắt sâu', correct: false, answer: null, yours: null });
  });

  it('keeps the last accepted guess', () => {
    const guessed = word({ guesses: [{ attemptNumber: 1, guess: 'gate', letters: ['CORRECT', 'CORRECT', 'ABSENT', 'ABSENT'] }] });

    expect(timedOutReview(guessed, false, deadline)?.yours).toBe('GATE');
  });

  it('is not reported for a word a guess already settled', () => {
    expect(timedOutReview(word(), true, deadline + 700)).toBeNull();
  });

  it('is not reported while time remains, as when the match is left early', () => {
    expect(timedOutReview(word(), false, deadline - 60_000)).toBeNull();
  });

  it('is not reported in a match without a clock', () => {
    expect(timedOutReview(word({ timeEnabled: false, deadlineAt: null }), false, deadline + 700)).toBeNull();
    expect(timedOutReview(null, false, deadline)).toBeNull();
  });
});
