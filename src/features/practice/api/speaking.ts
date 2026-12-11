// Ported from frontend/src/features/practice/speaking/speakingPracticeApi.ts. Keep behaviour in step with the web version.
import { File as ExpoFile } from 'expo-file-system'

import { apiRequest } from '@/src/lib/api-client'

/** What AI grading of a Speaking submission costs and the largest file the server accepts for one question. */
export interface SpeakingTerms {
  enabled?: boolean
  pointCost: number
  maxRecordingBytes: number
  retentionDays: number
}

export type SpeakingSubmissionStatus =
  | 'UPLOADING' | 'QUEUED' | 'ANALYZING' | 'GRADING' | 'PAYMENT_PENDING' | 'GRADED'
  | 'FAILED_RETRYABLE' | 'NEEDS_EXAMINER' | 'ABANDONED'
  /** Sent to an examiner the learner chose (Premium, from the web): the review is read with getSpeakingHumanReview. */
  | 'AWAITING_EXAMINER'

export interface SpeakingSubmissionRecording {
  questionVersionId: string
  sectionId: string
  partNo: number
  questionNo: number
  uploaded: boolean
  durationMs: number | null
  /** The question as the learner heard it; missing on submissions made before the server kept it. */
  question?: string | null
}

export interface SpeakingSubmission {
  id: string
  packageVersionId: string
  scope: 'FULL' | 'PART'
  status: SpeakingSubmissionStatus
  pointCost: number
  failureCode: string | null
  createdAt: string
  recordings: SpeakingSubmissionRecording[]
  result?: Record<string, unknown> | null
  /** The AI could not grade the answer and the server lets the learner send it to a teacher instead. */
  examinerFallbackAvailable?: boolean
}

const BASE = '/api/learning/speaking-practice'
/** A recording of a couple of minutes over a slow line needs longer than the usual request time. */
const UPLOAD_TIMEOUT_MS = 120_000

export function getSpeakingTerms(signal?: AbortSignal) {
  return apiRequest<SpeakingTerms>(`${BASE}/terms`, { auth: true, signal })
}

/** Who grades a Speaking answer: the AI (points or Premium) or an examiner the learner picks after uploading (Premium credit). */
export type SpeakingGradingMode = 'AI' | 'EXAMINER'

/**
 * Opens the submission; the server checks the points (402 when short) and that no other submission is waiting (409). With
 * `EXAMINER` it checks Premium instead (403 PREMIUM_REQUIRED) and that no earlier answer to this test still waits for its
 * examiner (409 EXAMINER_REVIEW_PENDING); no points are taken.
 */
export function createSpeakingSubmission(input: { requestId: string; packageVersionId: string; partSectionIds: string[]; consent: boolean; gradingMode?: SpeakingGradingMode }) {
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions`, { method: 'POST', auth: true, body: input })
}

/**
 * Sends one answer: a WAV file on the device. Expo SDK 58's fetch reads a multipart part through bytes(); React Native's
 * `{ uri }` part is refused there before any request is made (it surfaced as a lost connection), so the part reads the
 * file itself.
 */
export function uploadSpeakingRecording(submissionId: string, questionVersionId: string, wavUri: string, durationMs: number) {
  const wav = new ExpoFile(wavUri)
  const form = new FormData()
  form.append('file', { name: 'answer.wav', type: 'audio/wav', bytes: () => wav.bytes() } as unknown as Blob)
  form.append('durationMs', String(Math.max(0, Math.round(durationMs))))
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions/${submissionId}/recordings/${questionVersionId}`, {
    method: 'PUT', auth: true, body: form, timeoutMs: UPLOAD_TIMEOUT_MS,
  })
}

/**
 * Hands an examiner submission with every recording stored to the examiner the learner chose, spending one grading credit:
 * 402 with no credit left, 409 EXAMINER_UNAVAILABLE when that examiner cannot take it (choose another, nothing spent).
 * Safe to repeat: a submission already sent returns as it is.
 */
export function sendSpeakingToExaminer(submissionId: string, examinerId: string) {
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions/${submissionId}/send-to-examiner`, { method: 'POST', auth: true, body: { examinerId } })
}

export function completeSpeakingSubmission(submissionId: string) {
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions/${submissionId}/complete`, { method: 'POST', auth: true })
}

/**
 * Releases the grade of a graded submission and takes its points. The server does this in the learner's own request
 * (402 when the balance has fallen short since the check; safe to repeat), so the result page calls it by itself.
 */
export function settleSpeakingSubmission(submissionId: string) {
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions/${submissionId}/settle`, { method: 'POST', auth: true })
}

export function getSpeakingSubmission(submissionId: string, signal?: AbortSignal) {
  return apiRequest<SpeakingSubmission>(`${BASE}/submissions/${submissionId}`, { auth: true, signal })
}

/**
 * The examiner's review of a Speaking answer sent to them: PENDING until graded, CANCELLED if the request was withdrawn. The
 * server leaves out the fields it has no value for yet (a PENDING review has no band or criteria).
 */
export interface SpeakingHumanReview {
  reviewSubmissionId: string
  status: 'PENDING' | 'DONE' | 'CANCELLED'
  band?: number | null
  criteria?: { criterion: string; band?: number | null; comment?: string | null }[] | null
  feedback?: string | null
  /** What the examiner added to the bands, once DONE; absent when they added nothing. */
  speakingDetail?: SpeakingReviewDetail | null
}

/**
 * The examiner's notes on a Speaking answer (contract human-review-v1, "speakingDetail"). Every part may be missing.
 * `recordingIndex` is the position of the recording in the submission's `recordings`.
 */
export interface SpeakingReviewDetail {
  notes?: { recordingIndex: number; atMs: number; category: string; note: string; suggestion?: string | null }[] | null
  /** `modelAnswerAudio` is set when the examiner recorded a better way to say it; play it with getModelAnswerUrl. */
  questions?: { recordingIndex: number; comment?: string | null; modelAnswerAudio?: string | null }[] | null
  summary?: { strengths?: string | null; fixFirst?: string[] | null; nextBand?: string | null } | null
}

/** A signed address to play a file, valid `expiresInSeconds`; it is never stored. */
export interface AudioUrl { url: string; expiresInSeconds: number }

/** The learner's own stored answer to one question (404 SPEAKING_RECORDING_NOT_FOUND once past its retention). */
export function getSpeakingRecordingUrl(submissionId: string, questionVersionId: string) {
  return apiRequest<AudioUrl>(`${BASE}/submissions/${submissionId}/recordings/${questionVersionId}/url`, { auth: true })
}

/** The examiner's recorded model answer for the recording at `index` (404 MODEL_ANSWER_NOT_FOUND when none or expired). */
export function getModelAnswerUrl(submissionId: string, index: number) {
  return apiRequest<AudioUrl>(`${BASE}/submissions/${submissionId}/human-review/model-answers/${index}/url`, { auth: true })
}

export function getSpeakingHumanReview(submissionId: string, signal?: AbortSignal) {
  return apiRequest<SpeakingHumanReview>(`${BASE}/submissions/${submissionId}/human-review`, { auth: true, signal })
}
