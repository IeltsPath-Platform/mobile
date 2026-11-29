import type { WritingSubmission } from '../api/writing';

/**
 * Essays are graded in the background: a submit answers GRADING and the server's job grades it, retrying a dead run
 * once (lease 120 s, two attempts) before giving up. Polling every 3 s for 5 minutes covers that whole window.
 */
export const GRADING_POLL_MS = 3000;
export const GRADING_POLL_MAX_READS = 100;

export type WritingNotice = {
  title: string;
  message: string;
  /** Reading the essay again can change the outcome (the server retries the debit on each read). */
  canRetry: boolean;
};

const FAILED: Record<string, string> = {
  DAILY_LIMIT_REACHED: 'Bạn đã dùng hết lượt chấm bài hôm nay. Point chưa bị trừ, hãy gửi chấm lại vào ngày mai.',
  GRADING_ABANDONED: 'Hệ thống chấm bị gián đoạn nên chưa chấm xong bài này. Point chưa bị trừ, hãy gửi chấm lại.',
};
const FAILED_DEFAULT = 'Hệ thống chấm đang bận nên chưa chấm xong bài này. Point chưa bị trừ, hãy gửi chấm lại sau ít phút.';

/** What to tell the learner about an essay that has no grade to show yet; null when it is graded. */
export function writingNotice(submission: Pick<WritingSubmission, 'status' | 'code' | 'failureCode'>): WritingNotice | null {
  if (submission.status === 'PAYMENT_PENDING') {
    // Each read of the essay tries the debit again, so "Thử lại" is enough: no need to send the essay a second time.
    const message = submission.code === 'INSUFFICIENT_POINTS'
      ? 'Bài đã chấm xong nhưng số point chưa đủ nên kết quả chưa mở. Nạp thêm point rồi bấm Thử lại; point chỉ bị trừ khi bạn nhận được kết quả.'
      : 'Bài đã chấm xong nhưng chưa trừ được point nên kết quả chưa mở. Hãy bấm Thử lại sau ít phút.';
    return { title: 'Kết quả chưa mở', message, canRetry: true };
  }
  if (submission.status === 'FAILED') {
    return { title: 'Bài viết chưa có điểm', message: FAILED[submission.failureCode ?? ''] ?? FAILED_DEFAULT, canRetry: false };
  }
  return null;
}
