/** One graded card of a session. `correct` is the first attempt: a card missed and then repeated still counts as missed. */
export type ReviewOutcome<T extends { id: string }> = { card: T; correct: boolean };

export type ReviewSummary<T extends { id: string }> = {
  total: number;
  correct: number;
  percent: number;
  missed: T[];
};

/** Keeps the first outcome per card id, so the requeued retry of a wrong card does not rewrite the score. */
export function recordOutcome<T extends { id: string }>(
  outcomes: readonly ReviewOutcome<T>[],
  card: T,
  correct: boolean,
): ReviewOutcome<T>[] {
  return outcomes.some((outcome) => outcome.card.id === card.id) ? [...outcomes] : [...outcomes, { card, correct }];
}

export function summarizeReview<T extends { id: string }>(outcomes: readonly ReviewOutcome<T>[]): ReviewSummary<T> {
  const total = outcomes.length;
  const correct = outcomes.filter((outcome) => outcome.correct).length;
  return {
    total,
    correct,
    percent: total ? Math.round((correct / total) * 100) : 0,
    missed: outcomes.filter((outcome) => !outcome.correct).map((outcome) => outcome.card),
  };
}
