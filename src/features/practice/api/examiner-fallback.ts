import { ApiError, apiRequest } from '@/src/lib/api-client';

export type FallbackSkill = 'WRITING' | 'SPEAKING';

/**
 * Sends a submission the AI could not grade to the teachers' shared queue; resolves with the sends left today. The
 * server decides whether the submission may be sent and takes the fee itself: the points the AI grading would have
 * cost, so nothing for Premium. It uses no teacher grading credit; sends are capped per day instead.
 */
export async function sendExaminerFallback(submissionId: string, skill: FallbackSkill): Promise<number> {
  const path = skill === 'WRITING' ? 'writing-submissions' : 'speaking-practice/submissions';
  const result = await apiRequest<{ remainingToday?: number }>(`/api/learning/${path}/${encodeURIComponent(submissionId)}/examiner-fallback`, {
    method: 'POST',
    auth: true,
    ...(skill === 'SPEAKING' ? { body: { consent: true } } : {}),
  });
  return typeof result?.remainingToday === 'number' ? result.remainingToday : 0;
}

const BY_CODE: Record<string, string> = {
  INSUFFICIENT_POINTS: 'Số point chưa đủ để gửi giáo viên chấm. Bài của bạn được giữ lại, hãy nạp thêm point hoặc dùng gói Premium rồi gửi lại.',
  EXAMINER_FALLBACK_NOT_ALLOWED: 'Bài này hiện không gửi giáo viên chấm được. Hãy tải lại màn hình để xem trạng thái mới.',
  REVIEW_ESSAY_AI_ONLY: 'Bài ôn tập này chỉ do AI chấm, chưa gửi giáo viên được.',
  CONSENT_REQUIRED: 'Bạn cần đồng ý để giáo viên nghe bản ghi giọng nói trước khi gửi.',
  EXAMINER_FALLBACK_LIMIT: 'Bạn đã dùng hết lượt gửi giáo viên trong hôm nay. Hãy thử lại vào ngày mai.',
  // On a 503 the server may already hold the fee; sending again reuses it. Never claim nothing was taken.
  EXAMINER_FALLBACK_UNAVAILABLE: 'Chưa gửi được cho giáo viên lúc này. Hãy gửi lại sau, bạn chỉ bị trừ phí một lần cho bài này.',
  PAYMENT_UNAVAILABLE: 'Chưa xác nhận được phí chấm lúc này. Hãy gửi lại sau, bạn chỉ bị trừ phí một lần cho bài này.',
};

const BY_STATUS: Record<number, string> = {
  402: BY_CODE.INSUFFICIENT_POINTS!,
  409: BY_CODE.EXAMINER_FALLBACK_NOT_ALLOWED!,
  422: BY_CODE.CONSENT_REQUIRED!,
  429: BY_CODE.EXAMINER_FALLBACK_LIMIT!,
  503: BY_CODE.EXAMINER_FALLBACK_UNAVAILABLE!,
};

/** What to tell the learner when sending to a teacher failed: by the server's code first, then by status. */
export function examinerFallbackMessage(cause: unknown): string {
  if (!(cause instanceof ApiError)) return 'Chưa gửi được bài cho giáo viên. Hãy thử lại sau.';
  // A gateway 429 (too many requests) has no fallback code; the daily send limit does.
  if (cause.status === 429 && (!cause.code || cause.code === 'RATE_LIMITED')) return cause.message;
  return (cause.code ? BY_CODE[cause.code] : undefined) ?? BY_STATUS[cause.status] ?? 'Chưa gửi được bài cho giáo viên. Hãy thử lại sau.';
}
