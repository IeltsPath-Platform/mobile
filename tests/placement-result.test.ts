import { afterEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));

// The placement API reads recordings with expo-file-system, a native module the test runner cannot load.
vi.mock('expo-file-system', () => ({ File: class {} }));

// The real module imports React Native, which the test runner cannot load.
vi.mock('@/src/lib/api-client', () => {
  class MockApiError extends Error {
    readonly code?: string;
    constructor(readonly status: number, message: string, _details?: unknown, extras?: { code?: string }) {
      super(message);
      this.code = extras?.code;
    }
  }
  return { ApiError: MockApiError, apiRequest: apiRequestMock };
});

import { ApiError } from '@/src/lib/api-client';
import { PLACEMENT_NOT_FOUND, placementApi } from '@/src/features/placement/api';

const RESULT = '/api/assessments/attempts/a1/placement-result';
const ATTEMPT = '/api/assessments/attempts/a1';

/** Answers each path with a value, or throws the ApiError given for it. */
function respond(answers: Record<string, unknown>) {
  apiRequestMock.mockImplementation(async (path: string) => {
    const answer = answers[path];
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

afterEach(() => apiRequestMock.mockReset());

describe('placement result', () => {
  it('returns the graded result without reading the attempt', async () => {
    respond({ [RESULT]: { attemptId: 'a1', sections: null } });
    await expect(placementApi.result('a1')).resolves.toMatchObject({ attemptId: 'a1', sections: [] });
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the plain 404 while the learner\'s own attempt is still being graded', async () => {
    respond({ [RESULT]: new ApiError(404, 'Không tìm thấy kết quả bài thi.'), [ATTEMPT]: { id: 'a1' } });
    const error = await placementApi.result('a1').catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 404 });
    expect((error as ApiError).code).toBeUndefined();
  });

  it('marks an attempt that belongs to another account as not found', async () => {
    respond({ [RESULT]: new ApiError(404, 'x'), [ATTEMPT]: new ApiError(404, 'y') });
    await expect(placementApi.result('a1')).rejects.toMatchObject({ status: 404, code: PLACEMENT_NOT_FOUND });
  });

  it('keeps waiting when the attempt cannot be read for another reason', async () => {
    respond({ [RESULT]: new ApiError(404, 'x'), [ATTEMPT]: new ApiError(503, 'offline') });
    const error = await placementApi.result('a1').catch((caught: unknown) => caught);
    expect((error as ApiError).code).toBeUndefined();
  });
});
