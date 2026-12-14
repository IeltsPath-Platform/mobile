import { describe, expect, it } from 'vitest';

import { answerCount, readEssayMarks, readSpeakingMarks } from '@/src/features/placement/examiner-marks';

describe('readEssayMarks', () => {
  it('reads the essay, its marks and error codes', () => {
    const marks = readEssayMarks({
      essayText: 'He go to school.',
      annotations: [{ excerpt: 'go', start: 3, end: 5, errorCode: 'SVA', suggestion: 'goes' }],
      errorCodes: ['SVA'],
    });
    expect(marks).toEqual({
      essayText: 'He go to school.',
      annotations: [{ excerpt: 'go', start: 3, end: 5, errorCode: 'SVA', suggestion: 'goes' }],
      errorCodes: ['SVA'],
    });
  });

  it('drops marks that do not match the contract, keeping the rest', () => {
    const marks = readEssayMarks({
      essayText: 'He go to school.',
      annotations: [{ excerpt: 'go', start: 3, end: 5 }, { excerpt: 'school', start: 'x' }, 'bad'],
      errorCodes: ['SVA', 7] as unknown as string[],
    });
    expect(marks?.annotations).toEqual([{ excerpt: 'go', start: 3, end: 5 }]);
    expect(marks?.errorCodes).toEqual(['SVA']);
  });

  it('gives nothing without an essay to show the marks on', () => {
    expect(readEssayMarks(null)).toBeNull();
    expect(readEssayMarks({ essayText: '  ', annotations: [] })).toBeNull();
    expect(readEssayMarks({ annotations: 'not an array' })).toBeNull();
  });
});

describe('readSpeakingMarks', () => {
  it('reads the questions, notes, model answers and summary', () => {
    const marks = readSpeakingMarks({
      questions: ['Where do you live?', 'Do you like it?'],
      speakingDetail: {
        notes: [{ recordingIndex: 1, atMs: 4200, category: 'GRAMMAR', note: 'Thiếu chủ ngữ', suggestion: 'I like it' }],
        questions: [{ recordingIndex: 0, comment: 'Khá tốt', modelAnswerAudio: 'key' }],
        summary: { strengths: 'Phát âm rõ', fixFirst: ['Thì quá khứ'], nextBand: 'Mở rộng ý' },
      },
      errorCodes: [],
    });
    expect(marks?.questions).toHaveLength(2);
    expect(marks?.detail.notes?.[0]).toMatchObject({ recordingIndex: 1, atMs: 4200 });
    expect(marks?.detail.questions?.[0].modelAnswerAudio).toBe('key');
    expect(marks?.detail.summary?.fixFirst).toEqual(['Thì quá khứ']);
  });

  it('drops a malformed note and survives a malformed summary', () => {
    const marks = readSpeakingMarks({
      questions: ['Q1'],
      speakingDetail: { notes: [{ recordingIndex: -1, atMs: 0, category: 'X', note: 'n' }, { recordingIndex: 0, atMs: 10, category: 'FLUENCY', note: 'ok' }], summary: 'oops' },
    });
    expect(marks?.detail.notes).toHaveLength(1);
    expect(marks?.detail.summary).toBeNull();
  });

  it('gives nothing when the examiner left nothing beyond the bands', () => {
    expect(readSpeakingMarks(null)).toBeNull();
    expect(readSpeakingMarks({ questions: [], speakingDetail: null })).toBeNull();
    expect(readSpeakingMarks({ speakingDetail: { summary: { strengths: ' ', fixFirst: [' '] } } })).toBeNull();
  });
});

describe('answerCount', () => {
  it('lists every recorded question and any answer a note points past them', () => {
    const marks = readSpeakingMarks({ questions: ['Q1'], speakingDetail: { notes: [{ recordingIndex: 2, atMs: 0, category: 'FLUENCY', note: 'n' }] } })!;
    expect(answerCount(marks)).toBe(3);
  });

  it('caps a far index from bad data', () => {
    const marks = readSpeakingMarks({ speakingDetail: { notes: [{ recordingIndex: 5000, atMs: 0, category: 'FLUENCY', note: 'n' }] } })!;
    expect(answerCount(marks)).toBe(20);
  });
});
