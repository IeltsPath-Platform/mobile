/** Typed-answer matching shared by Learn, Test and the spaced review. Pure so it is unit-tested directly. */

export type AnswerKind = 'correct' | 'accent' | 'typo' | 'mixed-up' | 'blank' | 'wrong';

const PUNCTUATION = /[.,!?;:"'()]/g;

/** Case, extra spacing and punctuation never count as mistakes. */
export function normalizeAnswer(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(PUNCTUATION, ' ').replace(/\s+/g, ' ').trim();
}

/** Strips Vietnamese and Latin diacritics and tones, on top of normalizeAnswer. */
export function stripDiacritics(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(PUNCTUATION, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let prev = i;
    for (let j = 1; j <= b.length; j++) {
      const value = a[i - 1] === b[j - 1] ? row[j - 1] : Math.min(row[j - 1], prev, row[j]) + 1;
      row[j - 1] = prev;
      prev = value;
    }
    row[b.length] = prev;
  }
  return row[b.length];
}

/** Missing accents count as a mistake unless `ignoreAccents` is set. */
export function isTypedAnswerCorrect(typed: string, expected: string, ignoreAccents = false): boolean {
  if (ignoreAccents) {
    const answer = stripDiacritics(typed);
    return answer.length > 0 && answer === stripDiacritics(expected);
  }
  const answer = normalizeAnswer(typed);
  return answer.length > 0 && answer === normalizeAnswer(expected);
}

/** Says why an answer is right or wrong so the feedback can be specific ("only the accent differs"). */
export function classifyAnswer(given: string, expected: string, otherAnswers: readonly string[] = []): AnswerKind {
  const normGiven = normalizeAnswer(given);
  const normExpected = normalizeAnswer(expected);
  if (!normGiven) return 'blank';
  if (normGiven === normExpected) return 'correct';
  const mixedUp = otherAnswers.some((other) => {
    const norm = normalizeAnswer(other);
    return norm.length > 0 && norm !== normExpected && norm === normGiven;
  });
  if (mixedUp) return 'mixed-up';
  const strippedGiven = stripDiacritics(given);
  if (strippedGiven.length > 0 && strippedGiven === stripDiacritics(expected)) return 'accent';
  const maxDistance = normExpected.length <= 4 ? 1 : 2;
  if (levenshtein(normGiven, normExpected) <= maxDistance) return 'typo';
  return 'wrong';
}

/** A near miss the learner may overrule with "Tôi đã trả lời đúng". */
export function isNearMiss(kind: AnswerKind): boolean {
  return kind === 'accent' || kind === 'typo';
}

const FEEDBACK: Record<AnswerKind, string> = {
  correct: 'Chính xác!',
  accent: 'Gần đúng, chỉ sai dấu.',
  typo: 'Gần đúng, bạn gõ sai một vài chữ cái.',
  'mixed-up': 'Đây là đáp án của thẻ khác.',
  blank: 'Chưa nhập câu trả lời.',
  wrong: 'Chưa đúng.',
};

export function answerFeedbackText(kind: AnswerKind): string {
  return FEEDBACK[kind];
}

/** Typing hint: the first `count` letters of the answer, the rest masked ("e _ _ _ _"). Spaces in the answer stay visible. */
export function hintText(answer: string, count: number): string {
  const chars = [...answer.trim()];
  let revealed = 0;
  return chars
    .map((char) => {
      if (char === ' ') return ' ';
      if (revealed < count) {
        revealed += 1;
        return char;
      }
      return '_';
    })
    .join(' ')
    .replace(/ {3}/g, '   ');
}

/** More letters than the answer has gives nothing new; the hint button disappears at this point. */
export function maxHintLetters(answer: string): number {
  return [...answer.trim()].filter((char) => char !== ' ').length;
}

/**
 * A correct answer that needed typing hints was not recalled, so it is graded as missed:
 * the review API only takes correct/incorrect and the word should come back soon.
 */
export function ratingForAnswer(correct: boolean, hinted: boolean): 'good' | 'again' {
  return correct && !hinted ? 'good' : 'again';
}

export const HINTED_CORRECT_NOTE = 'Đúng (có dùng gợi ý) — sẽ ôn lại sớm.';

/** Only the first attempt of a card in a session is sent to the server; requeues and retry rounds are local practice. */
export function shouldSubmitReview(submitted: ReadonlySet<string>, cardId: string): boolean {
  return !submitted.has(cardId);
}
