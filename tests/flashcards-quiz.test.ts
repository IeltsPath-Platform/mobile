import { describe, expect, it } from 'vitest';

import {
  answerFeedbackText,
  classifyAnswer,
  isNearMiss,
  isTypedAnswerCorrect,
  levenshtein,
  normalizeAnswer,
  stripDiacritics,
} from '@/src/features/flashcards/quiz/answer';
import {
  applyLearnResult,
  buildChoices,
  canAskChoice,
  describeCorrectAnswer,
  describeResponse,
  generateTest,
  gradeQuestion,
  learnCounts,
  reviewKindFor,
  scoreTest,
  shuffle,
  startLearn,
  RETRY_GAP,
  type QuizCard,
} from '@/src/features/flashcards/quiz/questions';

const cards: QuizCard[] = [
  { id: 'a', front: 'resilient', back: 'kiên cường' },
  { id: 'b', front: 'ubiquitous', back: 'phổ biến' },
  { id: 'c', front: 'meticulous', back: 'tỉ mỉ' },
  { id: 'd', front: 'ephemeral', back: 'ngắn ngủi' },
  { id: 'e', front: 'candid', back: 'thẳng thắn' },
];
/** Deterministic random: cycles through fixed values. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('typed answer matching', () => {
  it('ignores case, spacing and punctuation', () => {
    expect(normalizeAnswer('  Hello,   World! ')).toBe('hello world');
    expect(isTypedAnswerCorrect('  RESILIENT. ', 'resilient')).toBe(true);
  });

  it('requires accents unless told otherwise', () => {
    expect(isTypedAnswerCorrect('kien cuong', 'kiên cường')).toBe(false);
    expect(isTypedAnswerCorrect('kien cuong', 'kiên cường', true)).toBe(true);
    expect(stripDiacritics('Đường')).toBe('duong');
  });

  it('never accepts an empty answer', () => {
    expect(isTypedAnswerCorrect('   ', 'x')).toBe(false);
    expect(isTypedAnswerCorrect('', '', true)).toBe(false);
  });

  it('computes edit distance', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('same', 'same')).toBe(0);
  });

  it('classifies near misses and mix-ups', () => {
    const others = cards.map((card) => card.front);
    expect(classifyAnswer('Resilient', 'resilient', others)).toBe('correct');
    expect(classifyAnswer('resilent', 'resilient', others)).toBe('typo');
    expect(classifyAnswer('kien cuong', 'kiên cường')).toBe('accent');
    expect(classifyAnswer('candid', 'resilient', others)).toBe('mixed-up');
    expect(classifyAnswer('banana', 'resilient', others)).toBe('wrong');
    expect(classifyAnswer('  ', 'resilient')).toBe('blank');
    expect(classifyAnswer('ab', 'abc')).toBe('typo');
    expect(classifyAnswer('xy', 'abcd')).toBe('wrong');
  });

  it('lets only accent and typo misses be overruled', () => {
    expect(isNearMiss('accent')).toBe(true);
    expect(isNearMiss('typo')).toBe(true);
    expect(isNearMiss('wrong')).toBe(false);
    expect(answerFeedbackText('correct')).toBe('Chính xác!');
  });
});

describe('multiple choice options', () => {
  it('gives the right answer plus three distinct distractors from the pool', () => {
    const options = buildChoices(cards[0], cards, 'back');
    expect(options).toHaveLength(4);
    expect(options).toContain('kiên cường');
    expect(new Set(options).size).toBe(4);
  });

  it('is deterministic for a given random source', () => {
    expect(buildChoices(cards[0], cards, 'back', seq(0.1, 0.9, 0.4))).toEqual(buildChoices(cards[0], cards, 'back', seq(0.1, 0.9, 0.4)));
  });

  it('gets shorter instead of failing when the pool is small', () => {
    expect(buildChoices(cards[0], cards.slice(0, 2), 'back')).toHaveLength(2);
    expect(buildChoices(cards[0], cards.slice(0, 1), 'back')).toEqual(['kiên cường']);
  });

  it('skips distractors that duplicate the answer or are blank', () => {
    const pool: QuizCard[] = [
      cards[0],
      { id: 'x', front: 'durable', back: 'Kiên cường.' },
      { id: 'y', front: 'blank', back: ' ' },
      { id: 'z', front: 'other', back: 'khác' },
    ];
    const options = buildChoices(cards[0], pool, 'back');
    expect(options.sort()).toEqual(['khác', 'kiên cường']);
  });

  it('only asks choice questions when there is something to choose between', () => {
    expect(canAskChoice(cards[0], cards, 'back')).toBe(true);
    expect(canAskChoice(cards[0], [cards[0]], 'back')).toBe(false);
  });

  it('shuffle keeps every item and does not mutate its input', () => {
    const input = [1, 2, 3, 4];
    const out = shuffle(input, seq(0.3, 0.6, 0.1));
    expect(out.sort()).toEqual([1, 2, 3, 4]);
    expect(input).toEqual([1, 2, 3, 4]);
  });
});

describe('test generation and grading', () => {
  it('rotates the chosen types over the picked cards', () => {
    const questions = generateTest(cards, { count: 3, types: ['choice', 'written', 'truefalse'], answerWith: 'back' });
    expect(questions.map((q) => q.type)).toEqual(['choice', 'written', 'truefalse']);
  });

  it('asks for the term when answering with the front', () => {
    const [q] = generateTest(cards, { count: 1, types: ['written'], answerWith: 'front' });
    expect(q.prompt).toBe(q.card.back);
    expect(q.answer).toBe(q.card.front);
  });

  it('clamps the count to the deck size and at least one', () => {
    expect(generateTest(cards, { count: 99, types: ['written'], answerWith: 'back' })).toHaveLength(5);
    expect(generateTest(cards, { count: 0, types: ['written'], answerWith: 'back' })).toHaveLength(1);
  });

  it('falls back to a single choice type when none is selected', () => {
    const questions = generateTest(cards, { count: 2, types: [], answerWith: 'back' });
    expect(questions.every((q) => q.type === 'choice')).toBe(true);
  });

  it('turns a choice question with no distractors into a written one', () => {
    const [q] = generateTest([cards[0]], { count: 1, types: ['choice', 'truefalse'], answerWith: 'back' });
    expect(q.type).toBe('written');
  });

  it('builds true/false pairs whose mark always matches the pair shown', () => {
    const seen = new Set<boolean>();
    for (let seed = 1; seed <= 40; seed++) {
      let state = seed;
      const random = () => ((state = (state * 48271) % 2147483647) / 2147483647);
      const [q] = generateTest(cards, { count: 1, types: ['truefalse'], answerWith: 'back' }, random);
      expect(q.type).toBe('truefalse');
      expect(q.pairIsCorrect).toBe(normalizeAnswer(q.shownPair ?? '') === normalizeAnswer(q.answer));
      expect(gradeQuestion(q, q.pairIsCorrect as boolean)).toBe(true);
      expect(gradeQuestion(q, !q.pairIsCorrect)).toBe(false);
      seen.add(q.pairIsCorrect as boolean);
    }
    expect(seen).toEqual(new Set([true, false]));
  });

  it('grades each type and treats a missing answer as wrong', () => {
    const base = { card: cards[0], prompt: 'resilient', answer: 'kiên cường' };
    expect(gradeQuestion({ ...base, type: 'choice', choices: [] }, 'kiên cường')).toBe(true);
    expect(gradeQuestion({ ...base, type: 'choice', choices: [] }, 'khác')).toBe(false);
    expect(gradeQuestion({ ...base, type: 'written' }, ' Kiên Cường ')).toBe(true);
    expect(gradeQuestion({ ...base, type: 'written' }, true)).toBe(false);
    expect(gradeQuestion({ ...base, type: 'written' }, undefined)).toBe(false);
  });

  it('scores a test and lists the wrong answers', () => {
    const base = { card: cards[0], prompt: 'p', answer: 'a' };
    const questions = [
      { ...base, type: 'written' as const },
      { ...base, type: 'written' as const },
      { ...base, type: 'truefalse' as const, pairIsCorrect: true, shownPair: 'a' },
    ];
    const result = scoreTest(questions, { 0: 'a', 1: 'nope' });
    expect(result).toMatchObject({ score: 1, total: 3, percent: 33 });
    expect(result.wrong.map((item) => item.index)).toEqual([1, 2]);
    expect(describeResponse(questions[1], 'nope')).toBe('nope');
    expect(describeResponse(questions[2], undefined)).toBe('Chưa trả lời');
    expect(describeResponse(questions[2], false)).toBe('Sai');
    expect(describeCorrectAnswer(questions[2])).toBe('Đúng (a)');
    expect(describeCorrectAnswer(questions[0])).toBe('a');
  });

  it('scores an empty test as zero without dividing by zero', () => {
    expect(scoreTest([], {})).toMatchObject({ score: 0, total: 0, percent: 0 });
  });
});

describe('learn rounds', () => {
  const ids = (state: { queue: string[] }) => [...state.queue].sort();

  it('starts with every card unlearned and queued once', () => {
    const state = startLearn(cards);
    expect(ids(state)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(learnCounts(state)).toEqual({ fresh: 5, learning: 0, mastered: 0 });
  });

  it('moves a card to learning after a right choice and sends it to the back', () => {
    const state = startLearn(cards);
    const first = state.queue[0];
    const next = applyLearnResult(state, true);
    expect(next.stages[first]).toBe(1);
    expect(next.queue.at(-1)).toBe(first);
    expect(next.answered).toBe(1);
  });

  it('masters a card after two right answers and drops it from the queue', () => {
    let state = startLearn(cards);
    const first = state.queue[0];
    state = applyLearnResult(state, true);
    state = { ...state, queue: [first, ...state.queue.filter((id) => id !== first)] };
    state = applyLearnResult(state, true);
    expect(state.stages[first]).toBe(2);
    expect(state.queue).not.toContain(first);
  });

  it('brings a wrong card back a few questions later and resets it', () => {
    const state = startLearn(cards);
    const first = state.queue[0];
    const next = applyLearnResult(state, false);
    expect(next.stages[first]).toBe(0);
    expect(next.queue.indexOf(first)).toBe(RETRY_GAP);
    expect(next.queue).toHaveLength(5);
  });

  it('puts a wrong card at the back when fewer cards than the gap are left', () => {
    const state = startLearn(cards.slice(0, 2));
    const first = state.queue[0];
    expect(applyLearnResult(state, false).queue.at(-1)).toBe(first);
  });

  it('finishes with an empty queue once every card is mastered', () => {
    let state = startLearn(cards.slice(0, 2));
    for (let guard = 0; state.queue.length && guard < 20; guard++) state = applyLearnResult(state, true);
    expect(state.queue).toEqual([]);
    expect(learnCounts(state).mastered).toBe(2);
    expect(applyLearnResult(state, true)).toBe(state);
  });
});

describe('question type of a due card', () => {
  it('flips new and first-box cards', () => {
    expect(reviewKindFor({ leitnerBox: 1, reviewCount: 0 }, true)).toBe('flip');
    expect(reviewKindFor({ leitnerBox: 3, reviewCount: 0 }, true)).toBe('flip');
    expect(reviewKindFor({ leitnerBox: 1, reviewCount: 4 }, true)).toBe('flip');
  });

  it('asks multiple choice in the middle boxes, falling back to a flip when it cannot', () => {
    expect(reviewKindFor({ leitnerBox: 2, reviewCount: 2 }, true)).toBe('choice');
    expect(reviewKindFor({ leitnerBox: 3, reviewCount: 5 }, true)).toBe('choice');
    expect(reviewKindFor({ leitnerBox: 3, reviewCount: 5 }, false)).toBe('flip');
  });

  it('asks the learner to type the word in the top boxes', () => {
    expect(reviewKindFor({ leitnerBox: 4, reviewCount: 6 }, false)).toBe('typed');
    expect(reviewKindFor({ leitnerBox: 5, reviewCount: 9 }, true)).toBe('typed');
  });
});
