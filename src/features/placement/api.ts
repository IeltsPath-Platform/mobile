// Ported from frontend/src/features/learning-path/api/httpLearningApi.ts (placement routes). Keep in step with the web.
import { File as ExpoFile } from 'expo-file-system';

import { ApiError, apiRequest } from '@/src/lib/api-client';
import type { ReadingAttempt } from '@/src/features/practice/api/attempts';
import type { AudioUrl } from '@/src/features/practice/api/speaking';
import type { WritingGradeView } from '@/src/features/practice/writing/result/writing-result-detail';

export type PlacementPool = 'BAND_0_3' | 'BAND_3_5' | 'BAND_5_9';
export type PlacementSkill = 'LISTENING' | 'READING' | 'WRITING' | 'SPEAKING';

export interface PlacementAssignment {
  assignmentId: string;
  pool: PlacementPool;
  packageId: string;
  packageVersionId: string;
  retakesLeft: number;
  nextRetakeAt: string | null;
}

export interface PlacementOptions {
  pools: { pool: PlacementPool; examCount: number }[];
  limitPer24h: number;
  retakesLeft: number;
  nextRetakeAt: string | null;
  hasPlacement: boolean;
  currentBand: number | null;
  openAssignment: PlacementAssignment | null;
}

export interface PlacementResult {
  attemptId: string;
  overallBand: number | null;
  completedAt: string | null;
  /** `atCeiling`: the band is the most this test can show, so the learner may be above it. */
  skills: { skill: PlacementSkill; band: number; atCeiling?: boolean }[];
  pool: PlacementPool | null;
  ceiling: number | null;
  reachedCeiling: boolean;
  partial: boolean;
  /** Skills whose essays or recordings the AI could not grade and a teacher will: the band of each arrives in a later version of this result. */
  pendingExaminerSkills?: PlacementSkill[];
  /** In test order; empty from a backend that predates the report. */
  sections: PlacementReportSection[];
  /** Comments from the Speaking grader; absent when the recordings were not graded. */
  speakingFeedback?: {
    summary: string | null;
    criteria: { code: string; band: number | null; comment: string | null }[];
    /** `AI` or `EXAMINER`; absent from a backend that predates it. */
    gradedBy?: string | null;
    /** What the examiner noted beyond the bands; only on recordings an examiner graded. */
    examiner?: PlacementExaminerMarks | null;
  } | null;
}

/**
 * What an examiner stored beyond the bands of a placement skill (contract placement-retake-v1, since 2026-12-13). Writing
 * fills the essay, its marks and error codes; Speaking fills the notes and the question of every recorded answer, in
 * recording order. Every part may be missing, and the two JSON parts are read defensively (see `readExaminerMarks`).
 */
export interface PlacementExaminerMarks {
  essayText?: string | null;
  annotations?: unknown;
  errorCodes?: string[] | null;
  speakingDetail?: unknown;
  questions?: string[] | null;
}

export interface PlacementReportSection {
  skill: PlacementSkill;
  title: string | null;
  /** Listening and Reading only. */
  questions: { number: number; prompt: string; learnerAnswer: string | null; correctAnswer: string | null; correct: boolean; explanation: string | null }[];
  /** Writing only. */
  essays: PlacementReportEssay[];
}

export interface PlacementReportEssay {
  task: string | null;
  /** Null while still being graded. */
  band: number | null;
  /** False when the learner handed the section in without an essay. */
  submitted: boolean;
  feedback: { summary: string | null; criteria: { code: string; band: number | null; comment: string | null }[]; focus: string[] } | null;
  /** `AI` or `EXAMINER`; absent from a backend that predates it. */
  gradedBy?: string | null;
  /** The essay as the examiner marked it; only on an essay an examiner graded. */
  examiner?: PlacementExaminerMarks | null;
}

/** The detail Learning keeps behind the AI's bands of a placement test. */
export interface PlacementTestGrades {
  /**
   * Null when no recording was sent; `result` has the shape of a Speaking practice result. `failureCode` says why a FAILED
   * one has no grade, `NO_SPEECH` when the recordings are silent.
   */
  speaking?: { status: string; result?: unknown; failureCode?: string | null } | null;
  /** The graded essays, each in the shape of a Writing practice result. */
  writing: { attemptItemId: string; submission: WritingGradeView }[];
}

/**
 * The AI grade behind an essay of the report, matched as the web matches it: same task and the band the report shows, so a
 * late grade with another band is not the one reported.
 */
export function gradedEssay(grades: PlacementTestGrades | undefined, essay: Pick<PlacementReportEssay, 'task' | 'band'>) {
  if (!grades || essay.band === null) return null;
  return grades.writing.find((item) => item.submission.task === essay.task && item.submission.overallBand === essay.band) ?? null;
}

/** The recordings were sent but hold no voice, so there is no Speaking band. */
export const isSilentSpeaking = (grades: PlacementTestGrades | undefined) => grades?.speaking?.failureCode === 'NO_SPEECH';

/** The grades were read and hold no spoken answer at all: nothing was recorded, which is not the same as a failed grade. */
export const hasNoSpeaking = (grades: PlacementTestGrades | undefined) => grades?.speaking === null;

/** The highest band the test could show for a skill that reached it, else null. */
export const skillCeiling = (result: Pick<PlacementResult, 'skills' | 'ceiling'>, skill: PlacementSkill) =>
  result.skills.some((entry) => entry.skill === skill && entry.atCeiling) ? result.ceiling : null;

/** Whether an examiner, not the AI, graded it: only then are there teacher's marks, and there is no AI result to report. */
export const gradedByTeacher = (graded: { gradedBy?: string | null } | null | undefined) => graded?.gradedBy === 'EXAMINER';

export interface LearningGoal {
  targetBand: number;
  /** ISO date (yyyy-mm-dd) in the future, or null when the learner has not picked one. */
  examDate: string | null;
  availableMinutesPerDay: number;
}

export interface CourseSummary {
  courseId: string;
  name: string;
  description?: string | null;
  bandLevel: number;
  topicCount: number;
  recommended: boolean;
}

/** One submitted placement attempt in the learner's history. */
export interface PlacementHistoryItem {
  attemptId: string;
  /** Null for an attempt made before the three pools. */
  pool: PlacementPool | null;
  submittedAt: string;
  /** False while essays or recordings are still being graded; the band is null then. */
  graded: boolean;
  overallBand: number | null;
  partial: boolean;
}

export interface PlacementHistoryPage {
  items: PlacementHistoryItem[];
  page: number;
  size: number;
  hasNext: boolean;
}

const HISTORY_PAGE_SIZE = 5;
const UPLOAD_TIMEOUT_MS = 90_000;

/** Error code of a placement result whose attempt does not belong to the signed-in learner. */
export const PLACEMENT_NOT_FOUND = 'PLACEMENT_ATTEMPT_NOT_FOUND';

/**
 * Whether the attempt is the signed-in learner's. Only a 404 says no: any other failure (offline, a server error) is
 * not proof, so the caller keeps treating the result as still being graded.
 */
async function ownsAttempt(attemptId: string, signal?: AbortSignal): Promise<boolean> {
  try {
    await apiRequest<unknown>(`/api/assessments/attempts/${attemptId}`, { auth: true, signal });
    return true;
  } catch (error) {
    return !(error instanceof ApiError && error.status === 404);
  }
}

export const placementApi = {
  options: (signal?: AbortSignal) => apiRequest<PlacementOptions>('/api/learning/placement-test/options', { auth: true, signal }),
  assign: (pool: PlacementPool) => apiRequest<PlacementAssignment>('/api/learning/placement-test/assignments', { method: 'POST', auth: true, body: { pool } }),
  release: (assignmentId: string) => apiRequest<void>(`/api/learning/placement-test/assignments/${encodeURIComponent(assignmentId)}/release`, { method: 'POST', auth: true }),
  /** The learner's latest placement attempt, or null (204) when they never started one. */
  current: (signal?: AbortSignal) => apiRequest<ReadingAttempt | null>('/api/assessments/attempts/placement/current', { auth: true, signal }),
  /** The learner's submitted placement attempts, newest first. */
  history: (page: number, signal?: AbortSignal) =>
    apiRequest<PlacementHistoryPage>(`/api/assessments/attempts/placement/history?page=${page}&size=${HISTORY_PAGE_SIZE}`, { auth: true, signal }),
  /** The server recognises a placement exam from its package; the client only says it is on a phone. */
  start: (packageVersionId: string) => apiRequest<ReadingAttempt>('/api/assessments/attempts', {
    method: 'POST', auth: true, body: { packageVersionId, mode: 'STANDARD', channel: 'MOBILE' },
  }),
  cancel: (attemptId: string) => apiRequest<void>(`/api/assessments/attempts/${attemptId}/cancel`, { method: 'POST', auth: true }),
  completeSection: (attemptId: string, sectionId: string) =>
    apiRequest<void>(`/api/assessments/attempts/${attemptId}/sections/${sectionId}/complete`, { method: 'POST', auth: true, body: {} }),
  submit: (attemptId: string) => apiRequest<ReadingAttempt>(`/api/assessments/attempts/${attemptId}/submit`, { method: 'POST', auth: true, body: {} }),
  /**
   * 404 until every essay and recording is graded and the attempt completes. The server also answers 404 for an attempt
   * that is not the learner's (a result link opened in another account), so on a 404 the attempt itself is read: when it
   * is not found either, the error carries {@link PLACEMENT_NOT_FOUND} and there is nothing to wait for.
   */
  result: async (attemptId: string, signal?: AbortSignal) => {
    try {
      const result = await apiRequest<PlacementResult>(`/api/assessments/attempts/${attemptId}/placement-result`, { auth: true, signal });
      return { ...result, sections: result.sections ?? [] };
    } catch (error) {
      if (error instanceof ApiError && error.status === 404 && !(await ownsAttempt(attemptId, signal))) {
        throw new ApiError(404, 'Không tìm thấy bài kiểm tra này trong tài khoản của bạn.', null, { code: PLACEMENT_NOT_FOUND });
      }
      throw error;
    }
  },
  /**
   * A short-lived address of the learner's own Speaking answer at `index` (recording order), beside the examiner's notes.
   * Only once the examiner finished the Speaking review; 404 when the recording is past its retention.
   */
  recordingUrl: (attemptId: string, index: number) =>
    apiRequest<AudioUrl>(`/api/assessments/attempts/${encodeURIComponent(attemptId)}/placement-result/recordings/${index}/url`, { auth: true }),
  /** The examiner's recorded model answer for the question at `index`; 404 when there is none. */
  modelAnswerUrl: (attemptId: string, index: number) =>
    apiRequest<AudioUrl>(`/api/assessments/attempts/${encodeURIComponent(attemptId)}/placement-result/model-answers/${index}/url`, { auth: true }),
  /**
   * The essays Learning graded behind the report's Writing band, each with its attempt item: the item is what a learner
   * names when reporting the AI result (as the web does).
   */
  testGrades: (attemptId: string, signal?: AbortSignal) =>
    apiRequest<PlacementTestGrades>(`/api/learning/test-grades/${encodeURIComponent(attemptId)}`, { auth: true, signal }),
  /** The learner's study goal, or null when none is set (404). */
  goal: async (signal?: AbortSignal) => {
    try {
      return await apiRequest<LearningGoal>('/api/users/me/learning-goals/active', { auth: true, signal });
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) return null;
      throw cause;
    }
  },
  saveGoal: (goal: LearningGoal) => apiRequest<void>('/api/users/me/learning-goals', { method: 'POST', auth: true, body: goal }),
  courses: (signal?: AbortSignal) => apiRequest<CourseSummary[]>('/api/learning/courses', { auth: true, signal }),
  /** Hands an essay or a recording of one item to the grader; the key makes a resend harmless. */
  submitAnswer: (body: { attemptItemId: string; promptSnapshot: string; skill: 'WRITING' | 'SPEAKING'; textPayload?: string; audioReference?: string; submissionKey: string }) =>
    apiRequest<{ id: string }>('/api/assessments/submissions', { method: 'POST', auth: true, body }),
  /**
   * Uploads a WAV answer. Expo SDK 58's fetch reads a multipart part through bytes(), so the part reads the file itself
   * (the same reason as the Speaking practice upload).
   */
  uploadRecording: (wavUri: string) => {
    const wav = new ExpoFile(wavUri);
    const form = new FormData();
    form.append('file', { name: 'speaking-recording.wav', type: 'audio/wav', bytes: () => wav.bytes() } as unknown as Blob);
    return apiRequest<{ mediaReference: string }>('/api/assessments/speaking-recordings', { method: 'POST', auth: true, body: form, timeoutMs: UPLOAD_TIMEOUT_MS });
  },
};
