import type { ReviewItem } from './review-log';
import type { CurrentWord } from './types';

/** The server closes a word a moment around its deadline; allow for the clock offset being slightly off. */
const DEADLINE_SLACK_MS = 1_500;

/**
 * The review entry for a word the clock closed, or null when it ended another way. The server never announces a timeout:
 * it only moves on, so a word that was still open past its deadline is the sign. `serverNow` is in server time.
 */
export function timedOutReview(word: CurrentWord | null, settledByGuess: boolean, serverNow: number): ReviewItem | null {
  if (!word || settledByGuess || !word.timeEnabled || !word.deadlineAt) return null;
  if (serverNow < Date.parse(word.deadlineAt) - DEADLINE_SLACK_MS) return null;
  return {
    id: word.playerWordId,
    meaning: word.meaning,
    correct: false,
    answer: null,
    yours: word.guesses[word.guesses.length - 1]?.guess.toUpperCase() ?? null,
  };
}
