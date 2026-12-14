import { z } from 'zod';

import type { ReviewAnnotation } from '@/src/features/practice/api/examiners';
import type { SpeakingReviewDetail } from '@/src/features/practice/api/speaking';

import type { PlacementExaminerMarks } from './api';

const annotationSchema = z.object({
  excerpt: z.string(),
  start: z.number().int(),
  end: z.number().int(),
  errorCode: z.string().nullish(),
  suggestion: z.string().nullish(),
});
const noteSchema = z.object({
  recordingIndex: z.number().int().nonnegative(),
  atMs: z.number().nonnegative(),
  category: z.string(),
  note: z.string(),
  suggestion: z.string().nullish(),
});
const questionSchema = z.object({
  recordingIndex: z.number().int().nonnegative(),
  comment: z.string().nullish(),
  modelAnswerAudio: z.string().nullish(),
});
const summarySchema = z.object({
  strengths: z.string().nullish(),
  fixFirst: z.array(z.string()).nullish(),
  nextBand: z.string().nullish(),
});

/** The entries of a JSON array that match the schema; anything else, or a value that is not an array, gives none. */
function readEach<T>(raw: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

const MAX_ANSWERS = 20;

const strings = (raw: unknown) => (Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : []);

export interface ExaminerEssayMarks {
  /** The essay the examiner graded, frozen at grading; the annotation offsets point into it. */
  essayText: string;
  annotations: ReviewAnnotation[];
  errorCodes: string[];
}

/** The examiner's marks on a placement essay, or null when there is no essay to show them on. */
export function readEssayMarks(marks: PlacementExaminerMarks | null | undefined): ExaminerEssayMarks | null {
  const essayText = typeof marks?.essayText === 'string' ? marks.essayText : '';
  if (!essayText.trim()) return null;
  return { essayText, annotations: readEach(marks?.annotations, annotationSchema), errorCodes: strings(marks?.errorCodes) };
}

export interface ExaminerSpeakingMarks {
  /** The question of every recorded answer, in recording order: the index is the one the audio endpoints take. */
  questions: string[];
  detail: SpeakingReviewDetail;
  errorCodes: string[];
}

/**
 * The examiner's notes on the placement Speaking answers, or null when they left nothing to show beyond the bands. A note
 * or a question that does not match the contract is dropped, so one bad entry never hides the rest.
 */
export function readSpeakingMarks(marks: PlacementExaminerMarks | null | undefined): ExaminerSpeakingMarks | null {
  if (!marks) return null;
  const detail = marks.speakingDetail && typeof marks.speakingDetail === 'object' ? (marks.speakingDetail as Record<string, unknown>) : {};
  const summary = summarySchema.safeParse(detail.summary ?? {});
  const read: ExaminerSpeakingMarks = {
    questions: strings(marks.questions),
    detail: {
      notes: readEach(detail.notes, noteSchema),
      questions: readEach(detail.questions, questionSchema),
      summary: summary.success ? summary.data : null,
    },
    errorCodes: strings(marks.errorCodes),
  };
  const hasSummary = Boolean(read.detail.summary?.strengths?.trim() || read.detail.summary?.nextBand?.trim() || read.detail.summary?.fixFirst?.some((item) => item.trim()));
  const nothing = read.questions.length === 0 && !read.detail.notes?.length && !read.detail.questions?.length && !hasSummary;
  return nothing ? null : read;
}

/**
 * How many answers to list: every recorded question, and any index a note or a model answer points to beyond them (an
 * older review without `questions` still lists its notes).
 */
export function answerCount(marks: ExaminerSpeakingMarks) {
  const indexes = [...(marks.detail.notes ?? []), ...(marks.detail.questions ?? [])].map((item) => item.recordingIndex + 1);
  // Capped: a placement test has a handful of Speaking questions, so a far index is bad data, not answers to list.
  return Math.min(Math.max(marks.questions.length, ...indexes, 0), MAX_ANSWERS);
}
