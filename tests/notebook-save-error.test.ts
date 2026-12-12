import { describe, expect, it, vi } from 'vitest';

import { notebookSaveError } from '@/src/features/practice/model/notebook-save-error';
import { ApiError } from '@/src/lib/api-client';

vi.mock('@/src/lib/api-client', () => {
  class MockApiError extends Error {
    constructor(readonly status: number, message: string) {
      super(message);
    }
  }
  return { ApiError: MockApiError };
});

describe('notebookSaveError', () => {
  it('does not ask to retry a word the library has withdrawn', () => {
    expect(notebookSaveError(new ApiError(404, 'Not found'))).toEqual({ message: 'Từ này đang tạm ẩn trong thư viện nên chưa lưu được.', retryable: false });
  });

  it('asks to retry any other failure', () => {
    expect(notebookSaveError(new ApiError(500, 'Server error')).retryable).toBe(true);
    expect(notebookSaveError(new TypeError('Network request failed')).retryable).toBe(true);
  });
});
