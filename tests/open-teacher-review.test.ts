import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock, pushMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn(), pushMock: vi.fn() }));
vi.mock('@/src/lib/api-client', () => ({ apiRequest: apiRequestMock, ApiError: class extends Error {} }));
vi.mock('expo-router', () => ({ router: { push: pushMock } }));

import { findTeacherReviewRoute, openTeacherReview } from '@/src/features/notifications/open-teacher-review';

const JOB = '2b20085d-9a83-4bc9-aa76-a0f73e6b958d';
const REVIEW = 'fe4e7148-f27f-4389-94b0-717ebf4281d0';
const WRITING = 'c15ddbda-f98e-41ef-bee4-1bd911681a20';
const SPEAKING = '57aa5e8b-ac0e-461f-b676-6d43d14752c8';
const OTHER = '11111111-1111-4111-8111-111111111111';

const job = (id: string, reviewSubmissionId: string | null) => ({
  id, reviewSubmissionId, skill: 'WRITING', state: 'COMPLETED', canChoose: false, changesLeft: 2, createdAt: '2026-12-04T12:32:02Z',
});
const review = (reviewSubmissionId: string, submissionId: string, skill = 'WRITING') => ({
  skill, submissionId, reviewSubmissionId, wordCount: 170, requestedAt: '2026-12-04T12:32:02Z',
});
const page = (items: unknown[], index: number, hasNext: boolean) => ({ items, page: index, size: 20, hasNext });

/** Answers the two reads in order: the learner's jobs, then pages of the answers sent to a teacher. */
function serve(jobs: unknown[], pages: unknown[]) {
  apiRequestMock.mockImplementation(async (path: string) => {
    if (path === '/api/assessments/grading-jobs/mine') return jobs;
    const index = Number(new URLSearchParams(path.split('?')[1]).get('page'));
    return pages[index];
  });
}

beforeEach(() => {
  apiRequestMock.mockReset();
  pushMock.mockReset();
});

describe('findTeacherReviewRoute', () => {
  it('opens the Writing result of the answer the job reviewed', async () => {
    serve([job(OTHER, OTHER), job(JOB, REVIEW)], [page([review(OTHER, OTHER), review(REVIEW, WRITING)], 0, false)]);
    await expect(findTeacherReviewRoute(JOB)).resolves.toBe(`/practice/writing-result/${WRITING}`);
  });

  it('opens the Speaking result for a spoken answer found on a later page', async () => {
    serve([job(JOB, REVIEW)], [page([review(OTHER, OTHER)], 0, true), page([review(REVIEW, SPEAKING, 'SPEAKING')], 1, false)]);
    await expect(findTeacherReviewRoute(JOB)).resolves.toBe(`/practice/speaking-result/${SPEAKING}`);
  });

  it('gives null when the job is not the learner\'s or has no review', async () => {
    serve([job(OTHER, OTHER)], []);
    await expect(findTeacherReviewRoute(JOB)).resolves.toBeNull();
    serve([job(JOB, null)], []);
    await expect(findTeacherReviewRoute(JOB)).resolves.toBeNull();
  });

  it('stops at the last page when the answer is not listed', async () => {
    serve([job(JOB, REVIEW)], [page([review(OTHER, OTHER)], 0, false)]);
    await expect(findTeacherReviewRoute(JOB)).resolves.toBeNull();
    expect(apiRequestMock).toHaveBeenCalledTimes(2);
  });
});

describe('openTeacherReview', () => {
  it('pushes the result screen it found', async () => {
    serve([job(JOB, REVIEW)], [page([review(REVIEW, WRITING)], 0, false)]);
    await openTeacherReview(JOB);
    expect(pushMock).toHaveBeenCalledWith(`/practice/writing-result/${WRITING}`);
  });

  it('falls back to the teacher reviews list without a job id, when not found or when a read fails', async () => {
    const list = { pathname: '/practice/history', params: { tab: 'teacher' } };
    await openTeacherReview(null);
    serve([], []);
    await openTeacherReview(JOB);
    apiRequestMock.mockRejectedValue(new Error('offline'));
    await openTeacherReview(JOB);
    expect(pushMock.mock.calls).toEqual([[list], [list], [list]]);
  });
});
