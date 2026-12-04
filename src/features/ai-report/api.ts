// Contract: backend/docs/contracts/ai-result-report-v1.md (learner API).
import { ApiError, apiRequest } from '@/src/lib/api-client';

/** `PLACEMENT_SPEAKING` names the Speaking part of a placement test by the placement attempt id. */
export type AiResultSubjectType = 'WRITING_SUBMISSION' | 'SPEAKING_SUBMISSION' | 'ASSESSMENT_ESSAY' | 'PLACEMENT_SPEAKING';
export type AiResultReportReason = 'OFFENSIVE' | 'WRONG_SCORE' | 'WRONG_FEEDBACK' | 'OTHER';
export type AiResultReportStatus = 'PENDING' | 'ACCEPTED' | 'DISMISSED';

export interface AiResultReport {
  id: string;
  subjectType: AiResultSubjectType;
  subjectId: string;
  reason: AiResultReportReason;
  note: string | null;
  status: AiResultReportStatus;
  /** Set only when accepted: SCORE (the score was wrong) or FEEDBACK (only the comments were). */
  fault: 'SCORE' | 'FEEDBACK' | null;
  /** The examiner's answer, shown to the learner; null while pending. */
  resolutionNote: string | null;
  refundedPoints: number;
  createdAt: string;
  resolvedAt: string | null;
  /** When an examiner should have answered by; null on reports older than the deadline. */
  dueAt: string | null;
}

export interface AiResultReportListItem extends AiResultReport {
  /** The assessment attempt for ASSESSMENT_ESSAY, the placement attempt for PLACEMENT_SPEAKING, else null. */
  attemptId: string | null;
  /** At most 160 characters of the question or the test title. */
  promptPreview: string | null;
}

export interface AiResultReportPage {
  items: AiResultReportListItem[];
  page: number;
  size: number;
  hasNext: boolean;
}

const BASE = '/api/learning/ai-result-reports';

/** The learner's report of one result, or null when they have not reported it. */
export async function getAiResultReport(subjectType: AiResultSubjectType, subjectId: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ subjectType, subjectId });
  try {
    return await apiRequest<AiResultReport>(`${BASE}?${params}`, { auth: true, signal });
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404 && cause.code === 'AI_RESULT_REPORT_NOT_FOUND') return null;
    throw cause;
  }
}

export function createAiResultReport(input: { subjectType: AiResultSubjectType; subjectId: string; reason: AiResultReportReason; note?: string }) {
  return apiRequest<AiResultReport>(BASE, { method: 'POST', auth: true, body: input });
}

/**
 * Whether an attempt is a placement test whose report the app can show. Asked of the placement report itself (404 for
 * any other test) rather than through the placement feature, which shows this feature's report box: that import would
 * make the two depend on each other.
 */
export async function isPlacementAttempt(attemptId: string) {
  try {
    await apiRequest<unknown>(`/api/assessments/attempts/${encodeURIComponent(attemptId)}/placement-result`, { auth: true });
    return true;
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404) return false;
    throw cause;
  }
}

export function listMyAiResultReports(page: number, size = 20, signal?: AbortSignal) {
  return apiRequest<AiResultReportPage>(`${BASE}/mine?page=${page}&size=${size}`, { auth: true, signal });
}
