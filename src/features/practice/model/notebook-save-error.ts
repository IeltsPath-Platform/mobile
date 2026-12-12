import { ApiError } from '@/src/lib/api-client';

/**
 * Why saving a meaning to the notebook failed. The word lookup also returns words the library has withdrawn and the
 * notebook answers 404 for them, so for those a retry cannot work.
 */
export function notebookSaveError(error: unknown): { message: string; retryable: boolean } {
  if (error instanceof ApiError && error.status === 404) return { message: 'Từ này đang tạm ẩn trong thư viện nên chưa lưu được.', retryable: false };
  return { message: 'Chưa lưu được. Hãy thử lại.', retryable: true };
}
