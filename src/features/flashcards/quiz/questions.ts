import { isTypedAnswerCorrect, normalizeAnswer } from './answer';

/** A card as the quiz modes see it: `front` is the term, `back` the meaning. */
export type QuizCard = { id: string; front: string; back: string; imageUrl?: string | null };
export type AnswerSide = 'front' | 'back';
export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const MAX_CHOICES = 4;

/**
 * The correct value plus up to three distinct distractors from other cards of the same pool.
 * With fewer than four usable cards the list is simply shorter; empty values never appear as options.
 */
export function buildChoices(card: QuizCard, pool: readonly QuizCard[], side: AnswerSide, random: Random = Math.random): string[] {
  const correct = card[side];
  const seen = new Set([normalizeAnswer(correct)]);
  const distractors: string[] = [];
  for (const other of shuffle(pool, random)) {
    const value = other[side];
    const key = normalizeAnswer(value);
    if (other.id === card.id || !key || seen.has(key)) continue;
    seen.add(key);
    distractors.push(value);
    if (distractors.length === MAX_CHOICES - 1) break;
  }
  return shuffle([correct, ...distractors], random);
}

/** Multiple choice only makes sense with at least one wrong option next to the right one. */
export function canAskChoice(card: QuizCard, pool: readonly QuizCard[], side: AnswerSide): boolean {
  return buildChoices(card, pool, side, () => 0).length >= 2;
}

// ---------------------------------------------------------------- Test mode

export type TestQuestionType = 'choice' | 'truefalse' | 'written';
export type TestQuestion = {
  card: QuizCard;
  type: TestQuestionType;
  /** Shown as the question; the learner answers with the other side. */
  prompt: string;
  answer: string;
  choices?: string[];
  /** True/false: the pairing shown, which may be wrong on purpose. */
  shownPair?: string;
  pairIsCorrect?: boolean;
};
export type TestOptions = { count: number; types: TestQuestionType[]; answerWith: AnswerSide };
export type TestResponse = string | boolean;

export const TEST_TYPE_LABELS: Record<TestQuestionType, string> = {
  choice: 'Trắc nghiệm',
  truefalse: 'Đúng / Sai',
  written: 'Tự luận',
};

/** Picks `count` cards and rotates the chosen question types across them. */
export function generateTest(cards: readonly QuizCard[], options: TestOptions, random: Random = Math.random): TestQuestion[] {
  const promptSide: AnswerSide = options.answerWith === 'front' ? 'back' : 'front';
  const picked = shuffle(cards, random).slice(0, Math.max(1, Math.min(options.count, cards.length)));
  const types = options.types.length ? options.types : (['choice'] as TestQuestionType[]);
  return picked.map((card, index) => {
    const base = { card, prompt: card[promptSide], answer: card[options.answerWith] };
    let type = types[index % types.length];
    if (type === 'choice') {
      const choices = buildChoices(card, cards, options.answerWith, random);
      // A lone option is not a question; fall back to typing the answer.
      if (choices.length < 2) type = 'written';
      else return { ...base, type, choices };
    }
    if (type === 'truefalse') {
      const others = cards.filter((other) => other.id !== card.id);
      if (others.length === 0) return { ...base, type: 'written' as const };
      const wantCorrect = random() < 0.5;
      const wrongPair = others[Math.floor(random() * others.length)][options.answerWith];
      const shownPair = wantCorrect ? base.answer : wrongPair;
      // Two cards can share a meaning; then the "wrong" pair is in fact right.
      const pairIsCorrect = normalizeAnswer(shownPair) === normalizeAnswer(base.answer);
      return { ...base, type, shownPair, pairIsCorrect };
    }
    return { ...base, type: 'written' as const };
  });
}

export function gradeQuestion(question: TestQuestion, response: TestResponse | undefined): boolean {
  if (response === undefined) return false;
  if (question.type === 'truefalse') return response === question.pairIsCorrect;
  if (question.type === 'choice') return response === question.answer;
  return typeof response === 'string' && isTypedAnswerCorrect(response, question.answer);
}

export type TestResult = { score: number; total: number; percent: number; wrong: { index: number; question: TestQuestion; response: TestResponse | undefined }[] };

export function scoreTest(questions: readonly TestQuestion[], responses: Readonly<Record<number, TestResponse>>): TestResult {
  const wrong: TestResult['wrong'] = [];
  questions.forEach((question, index) => {
    if (!gradeQuestion(question, responses[index])) wrong.push({ index, question, response: responses[index] });
  });
  const total = questions.length;
  const score = total - wrong.length;
  return { score, total, percent: total ? Math.round((score / total) * 100) : 0, wrong };
}

export function describeResponse(question: TestQuestion, response: TestResponse | undefined): string {
  if (response === undefined || response === '') return 'Chưa trả lời';
  if (typeof response === 'boolean') return response ? 'Đúng' : 'Sai';
  return response;
}

/** What the right answer looks like in the wrong-answer list. */
export function describeCorrectAnswer(question: TestQuestion): string {
  return question.type === 'truefalse' ? `${question.pairIsCorrect ? 'Đúng' : 'Sai'} (${question.answer})` : question.answer;
}

// --------------------------------------------------------------- Learn mode

/** 0 = not learned, 1 = chose the right meaning, 2 = learned (typed it correctly too). */
export type LearnStage = 0 | 1 | 2;
export type LearnState = { stages: Record<string, LearnStage>; queue: string[]; answered: number };

/** A wrong card comes back a few questions later instead of immediately. */
export const RETRY_GAP = 3;

export function startLearn(cards: readonly QuizCard[], random: Random = Math.random): LearnState {
  return {
    stages: Object.fromEntries(cards.map((card) => [card.id, 0 as LearnStage])),
    queue: shuffle(cards.map((card) => card.id), random),
    answered: 0,
  };
}

/** Applies the result for the card at the head of the queue. */
export function applyLearnResult(state: LearnState, correct: boolean): LearnState {
  const [id, ...rest] = state.queue;
  if (id === undefined) return state;
  const stage = state.stages[id] ?? 0;
  const next = (correct ? Math.min(stage + 1, 2) : 0) as LearnStage;
  let queue = rest;
  if (next !== 2) {
    const at = correct ? rest.length : Math.min(RETRY_GAP, rest.length);
    queue = [...rest.slice(0, at), id, ...rest.slice(at)];
  }
  return { stages: { ...state.stages, [id]: next }, queue, answered: state.answered + 1 };
}

export function learnCounts(state: LearnState): { fresh: number; learning: number; mastered: number } {
  const counts = { fresh: 0, learning: 0, mastered: 0 };
  for (const stage of Object.values(state.stages)) counts[stage === 0 ? 'fresh' : stage === 1 ? 'learning' : 'mastered'] += 1;
  return counts;
}

// ------------------------------------------------------------ Spaced review

export type ReviewKind = 'flip' | 'choice' | 'typed' | 'fill';

/** Level data the due-cards endpoint exposes for each card (Leitner box 1..5 and review count). */
export type ReviewLevel = { leitnerBox: number; reviewCount: number };

/**
 * Picks the question type from the card's progress, as the SRS spec asks:
 * never reviewed or box 1 = flip the card, box 2-3 = multiple choice, box 4+ = type the word.
 * From box 2 up, a card whose example contains the term (`fillAvailable`) alternates with a fill-in-the-blank
 * question on every other review. `choiceAvailable` is false when the pool is too small for options; the card is then flipped.
 */
export function reviewKindFor(level: ReviewLevel, choiceAvailable: boolean, fillAvailable = false): ReviewKind {
  if (level.reviewCount <= 0 || level.leitnerBox <= 1) return 'flip';
  if (fillAvailable && level.reviewCount % 2 === 1) return 'fill';
  if (level.leitnerBox >= 4) return 'typed';
  return choiceAvailable ? 'choice' : 'flip';
}

// ------------------------------------------------------------ Fill in the blank

export type FillBlank = {
  /** The example sentence with the term replaced by a blank. */
  masked: string;
  /** The word as it appears in the sentence (may be inflected). */
  token: string;
  /** Every answer that counts: the inflected token and the dictionary form. */
  accepted: string[];
};

export const BLANK = '_____';

/** A trailing e or y is dropped from longer terms so "create" matches "created" and "study" matches "studies". */
function stemOf(term: string): string {
  const lower = term.trim().toLowerCase();
  return lower.length >= 5 ? lower.replace(/[ey]$/, '') : lower;
}

const INFLECTION_SUFFIX = /^(?:s|es|d|ed|ing|ies|ied|er)$/;

/** True when the whole token is the term itself, or the term's stem plus a known inflection ("studied" for "study"). */
function isFormOf(token: string, term: string, stem: string): boolean {
  if (token === term) return true;
  if (!token.startsWith(stem)) return false;
  return INFLECTION_SUFFIX.test(token.slice(stem.length));
}

/**
 * Blanks the first whole word of the example that is the term (case-insensitive), else one that is the term's stem plus a
 * common inflection suffix, so "car" never blanks "careful". A multi-word term is blanked as a whole phrase. Null when the example does not contain the term.
 */
export function buildFillBlank(example: string | null | undefined, term: string): FillBlank | null {
  const text = (example ?? '').trim();
  const clean = term.trim();
  if (!text || !clean) return null;
  if (/\s/.test(clean)) {
    const at = text.toLowerCase().indexOf(clean.toLowerCase());
    if (at < 0) return null;
    const token = text.slice(at, at + clean.length);
    return { masked: `${text.slice(0, at)}${BLANK}${text.slice(at + clean.length)}`, token, accepted: [token, clean] };
  }
  const stem = stemOf(clean);
  const word = /[\p{L}][\p{L}'’-]*/gu;
  const tokens = [...text.matchAll(word)];
  const match = tokens.find((m) => m[0].toLowerCase() === clean.toLowerCase()) ?? tokens.find((m) => isFormOf(m[0].toLowerCase(), clean.toLowerCase(), stem));
  if (!match) return null;
  const token = match[0];
  return {
    masked: `${text.slice(0, match.index)}${BLANK}${text.slice(match.index + token.length)}`,
    token,
    accepted: token.toLowerCase() === clean.toLowerCase() ? [token] : [token, clean],
  };
}
