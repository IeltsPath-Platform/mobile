/** Learner-facing labels for notification preference switches, grouped by who the notice is for. */
export type PreferenceGroup = 'learning' | 'premium' | 'examiner' | 'other';

export const PREFERENCE_COPY: Record<string, { title: string; detail: string; group: PreferenceGroup }> = {
  'assessment.grading-completed.v1': {
    title: 'Đã có kết quả chấm',
    detail: 'Khi bài viết của bạn được chấm xong.',
    group: 'learning',
  },
  'assessment.result-ready.v1': {
    title: 'Đã có kết quả bài thi',
    detail: 'Khi kết quả bài thi của bạn đã sẵn sàng.',
    group: 'learning',
  },
  'access.subscription-granted.v1': {
    title: 'Đã kích hoạt Premium',
    detail: 'Khi quyền Premium được cấp cho tài khoản.',
    group: 'premium',
  },
  'access.subscription-expiry-notice.v1': {
    title: 'Premium sắp hết hạn',
    detail: 'Nhắc khi quyền Premium sắp hết hạn hoặc đã hết hạn.',
    group: 'premium',
  },
  'library.vocabulary-review-due.v1': {
    title: 'Từ vựng đến hạn ôn',
    detail: 'Nhắc mỗi sáng khi bạn có từ vựng đến hạn ôn tập.',
    group: 'learning',
  },
  'learning.ai-result-report-resolved.v1': {
    title: 'Trả lời báo cáo kết quả AI',
    detail: 'Khi giáo viên xem xong báo cáo bạn gửi về kết quả AI chấm.',
    group: 'learning',
  },
  'assessment.grading-requested.v1': {
    title: 'Bài viết cần chấm',
    detail: 'Khi học viên chọn bạn chấm bài.',
    group: 'examiner',
  },
  'assessment.grading-due-soon.v1': {
    title: 'Sắp đến hạn chấm',
    detail: 'Nhắc khi bài được giao sắp đến hạn.',
    group: 'examiner',
  },
  'assessment.grading-overdue.v1': {
    title: 'Giáo viên chấm quá hạn',
    detail: 'Khi giáo viên chưa chấm bài của bạn sau 48 giờ.',
    group: 'learning',
  },
};

// A type this version does not know gets a plain label: the raw event code means nothing to the learner.
export const preferenceCopy = (type: string) =>
  PREFERENCE_COPY[type] ?? { title: 'Thông báo khác', detail: 'Loại thông báo mới. Cập nhật ứng dụng để xem chi tiết.', group: 'other' as const };
