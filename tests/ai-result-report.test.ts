import { afterEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));

// The placement API reads recordings with expo-file-system, a native module the test runner cannot load.
vi.mock('expo-file-system', () => ({ File: class {} }));

// The real module imports React Native, which the test runner cannot load.
vi.mock('@/src/lib/api-client', () => {
  class MockApiError extends Error {
    readonly code?: string;
    constructor(readonly status: number, message: string, details?: Record<string, string> | null) {
      super(message);
      this.code = details?.code;
    }
  }
  return { ApiError: MockApiError, apiRequest: apiRequestMock };
});

import { ApiError } from '@/src/lib/api-client';
import { createAiResultReport, getAiResultReport, listMyAiResultReports, type AiResultReport } from '@/src/features/ai-report/api';
import { isFreeSubject, noteProblem, reportOutcome, reportTitle, subjectRoute } from '@/src/features/ai-report/view';
import { gradedEssay, hasNoSpeaking, isSilentSpeaking, placementApi, skillCeiling } from '@/src/features/placement/api';

const report = (over: Partial<AiResultReport> = {}): AiResultReport => ({
  id: 'r1', subjectType: 'WRITING_SUBMISSION', subjectId: 's1', reason: 'WRONG_SCORE', note: null, status: 'PENDING',
  fault: null, resolutionNote: null, refundedPoints: 0, createdAt: '2026-12-02T08:00:00Z', resolvedAt: null, dueAt: '2026-12-05T08:00:00Z',
  ...over,
});

afterEach(() => apiRequestMock.mockReset());

describe('AI result report API', () => {
  it('reads the report of one result by type and id', async () => {
    apiRequestMock.mockResolvedValue(report());
    await getAiResultReport('SPEAKING_SUBMISSION', 'abc');
    expect(apiRequestMock.mock.calls[0]![0]).toBe('/api/learning/ai-result-reports?subjectType=SPEAKING_SUBMISSION&subjectId=abc');
  });

  it('treats "no report yet" as null, not as an error', async () => {
    apiRequestMock.mockRejectedValue(new ApiError(404, 'none', { code: 'AI_RESULT_REPORT_NOT_FOUND' }));
    await expect(getAiResultReport('WRITING_SUBMISSION', 's1')).resolves.toBeNull();
  });

  it('passes other errors on', async () => {
    apiRequestMock.mockRejectedValue(new ApiError(404, 'gone', { code: 'AI_RESULT_NOT_FOUND' }));
    await expect(getAiResultReport('WRITING_SUBMISSION', 's1')).rejects.toBeInstanceOf(ApiError);
  });

  it('posts the report and lists the learner\'s reports page by page', async () => {
    apiRequestMock.mockResolvedValue(report());
    await createAiResultReport({ subjectType: 'WRITING_SUBMISSION', subjectId: 's1', reason: 'OTHER', note: 'x' });
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/learning/ai-result-reports', expect.objectContaining({
      method: 'POST', body: { subjectType: 'WRITING_SUBMISSION', subjectId: 's1', reason: 'OTHER', note: 'x' },
    }));
    await listMyAiResultReports(2);
    expect(apiRequestMock.mock.calls[1]![0]).toBe('/api/learning/ai-result-reports/mine?page=2&size=20');
  });
});

describe('report form and outcome', () => {
  it('asks for a reason, and for a note only with OTHER', () => {
    expect(noteProblem(null, '')).toMatch(/lý do/);
    expect(noteProblem('WRONG_SCORE', '')).toBeNull();
    expect(noteProblem('OTHER', '   ')).toMatch(/Lý do khác/);
    expect(noteProblem('OTHER', 'sai')).toBeNull();
    expect(noteProblem('WRONG_FEEDBACK', 'a'.repeat(1001))).toMatch(/1000/);
  });

  it('shows the deadline while pending, and says when it has passed', () => {
    expect(reportOutcome(report(), Date.parse('2026-12-03T00:00:00Z'))).toMatchObject({ tone: 'wait', text: expect.stringMatching(/trước/) });
    expect(reportOutcome(report(), Date.parse('2026-12-06T00:00:00Z')).text).toMatch(/quá thời hạn/);
    expect(reportOutcome(report({ dueAt: null })).text).toMatch(/xem lại/);
  });

  it('names the refund only when points were refunded', () => {
    const accepted = reportOutcome(report({ status: 'ACCEPTED', fault: 'SCORE', refundedPoints: 3 }));
    expect(accepted).toMatchObject({ tone: 'done', text: expect.stringContaining('3 point sẽ được hoàn') });
    expect(reportOutcome(report({ status: 'ACCEPTED', fault: 'FEEDBACK', refundedPoints: 0 })).text).not.toMatch(/hoàn/);
    expect(reportOutcome(report({ status: 'DISMISSED' })).tone).toBe('stop');
  });

  it('opens the result screens the app has, and nothing for an essay of a test', () => {
    expect(subjectRoute('WRITING_SUBMISSION', 'a')).toBe('/practice/writing-result/a');
    expect(subjectRoute('SPEAKING_SUBMISSION', 'b')).toBe('/practice/speaking-result/b');
    expect(subjectRoute('ASSESSMENT_ESSAY', 'c')).toBeNull();
    // A placement Speaking report names the placement attempt, whose report the app shows.
    expect(subjectRoute('PLACEMENT_SPEAKING', 'p')).toBe('/placement/p/result?from=history');
    expect(reportTitle({ subjectType: 'PLACEMENT_SPEAKING', promptPreview: null })).toBe('Phần Speaking của bài kiểm tra trình độ');
    expect(reportTitle({ subjectType: 'WRITING_SUBMISSION', promptPreview: 'Some people think' })).toBe('Some people think');
    expect(isFreeSubject('PLACEMENT_SPEAKING') && isFreeSubject('ASSESSMENT_ESSAY') && !isFreeSubject('WRITING_SUBMISSION')).toBe(true);
    expect(subjectRoute('WRITING_SUBMISSION', null)).toBeNull();
  });
});

describe('placement essays', () => {
  const grades = {
    writing: [
      { attemptItemId: 'item-1', submission: { task: 'TASK_1', overallBand: 5.5 } },
      { attemptItemId: 'item-2', submission: { task: 'TASK_2', overallBand: 6 } },
    ],
  };

  it('reads the grades of the attempt from Learning', async () => {
    apiRequestMock.mockResolvedValue(grades);
    await placementApi.testGrades('a/b');
    expect(apiRequestMock.mock.calls[0]![0]).toBe('/api/learning/test-grades/a%2Fb');
  });

  it('finds the grade of the essay with the same task and band, as the web does', () => {
    expect(gradedEssay(grades, { task: 'TASK_2', band: 6 })).toBe(grades.writing[1]);
    // A later grade with another band is not the result the report shows.
    expect(gradedEssay(grades, { task: 'TASK_2', band: 6.5 })).toBeNull();
    expect(gradedEssay(grades, { task: 'TASK_1', band: null })).toBeNull();
    expect(gradedEssay(undefined, { task: 'TASK_1', band: 5.5 })).toBeNull();
  });

  it('tells silent recordings from a Speaking part that was skipped or failed for another reason', () => {
    expect(isSilentSpeaking({ writing: [], speaking: { status: 'FAILED', failureCode: 'NO_SPEECH' } })).toBe(true);
    expect(isSilentSpeaking({ writing: [], speaking: { status: 'FAILED', failureCode: 'TIMEOUT' } })).toBe(false);
    expect(isSilentSpeaking({ writing: [], speaking: null })).toBe(false);
    expect(isSilentSpeaking(undefined)).toBe(false);
  });

  it('says nothing was recorded only once the grades were read', () => {
    expect(hasNoSpeaking({ writing: [], speaking: null })).toBe(true);
    expect(hasNoSpeaking({ writing: [], speaking: { status: 'FAILED', failureCode: 'NO_SPEECH' } })).toBe(false);
    expect(hasNoSpeaking(undefined)).toBe(false);
  });

  it('gives the ceiling of the test only for the skill that reached it', () => {
    const result = { ceiling: 3, skills: [{ skill: 'WRITING' as const, band: 3, atCeiling: true }, { skill: 'READING' as const, band: 0, atCeiling: false }] };
    expect(skillCeiling(result, 'WRITING')).toBe(3);
    expect(skillCeiling(result, 'READING')).toBeNull();
    expect(skillCeiling(result, 'SPEAKING')).toBeNull();
  });
});
