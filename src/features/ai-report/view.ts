import type { AiResultReport, AiResultReportReason, AiResultSubjectType } from './api';
import { dateTimeText } from '@/src/lib/dates';

/** The reasons in the order the sheet lists them; the server accepts exactly these four. */
export const REPORT_REASONS: { value: AiResultReportReason; label: string; hint: string }[] = [
  { value: 'WRONG_SCORE', label: 'Điểm chưa đúng', hint: 'Band AI chấm cao hoặc thấp hơn bài thật.' },
  { value: 'WRONG_FEEDBACK', label: 'Nhận xét chưa đúng', hint: 'Lỗi được chỉ ra không có, hoặc cách sửa sai.' },
  { value: 'OFFENSIVE', label: 'Nội dung không phù hợp', hint: 'Nhận xét có lời lẽ xúc phạm hoặc nhạy cảm.' },
  { value: 'OTHER', label: 'Lý do khác', hint: 'Hãy ghi rõ vấn đề ở ô ghi chú.' },
];

export const NOTE_MAX = 1000;

export function reasonLabel(reason: AiResultReportReason) {
  return REPORT_REASONS.find((item) => item.value === reason)?.label ?? 'Lý do khác';
}

/** The note the server would refuse, as the message to show; null when the form can be sent. */
export function noteProblem(reason: AiResultReportReason | null, note: string) {
  if (!reason) return 'Hãy chọn lý do báo cáo.';
  if (note.length > NOTE_MAX) return `Ghi chú không được dài quá ${NOTE_MAX} ký tự.`;
  if (reason === 'OTHER' && !note.trim()) return 'Hãy ghi rõ vấn đề khi chọn Lý do khác.';
  return null;
}

export const SUBJECT_LABEL: Record<AiResultSubjectType, string> = {
  WRITING_SUBMISSION: 'Writing',
  SPEAKING_SUBMISSION: 'Speaking',
  ASSESSMENT_ESSAY: 'Bài thi Writing',
  PLACEMENT_SPEAKING: 'Speaking kiểm tra trình độ',
};

/** The title of a report in the list: the question or test the server names, else what kind of result it was. */
export function reportTitle(item: { subjectType: string; promptPreview?: string | null }) {
  if (item.promptPreview?.trim()) return item.promptPreview;
  // The server names no prompt for the Speaking part of a placement test.
  return item.subjectType === 'PLACEMENT_SPEAKING' ? 'Phần Speaking của bài kiểm tra trình độ' : 'Bài làm đã chấm';
}

/** Results graded for free (tests): an accepted report refunds nothing. */
export const isFreeSubject = (subjectType: string) => subjectType === 'ASSESSMENT_ESSAY' || subjectType === 'PLACEMENT_SPEAKING';

/** The result screen of a reported subject; null for essays of a test, which have no screen in the app. */
export function subjectRoute(subjectType: string | null | undefined, subjectId: string | null | undefined) {
  if (!subjectId) return null;
  if (subjectType === 'WRITING_SUBMISSION') return `/practice/writing-result/${subjectId}`;
  if (subjectType === 'SPEAKING_SUBMISSION') return `/practice/speaking-result/${subjectId}`;
  // The subject of a placement Speaking report is the placement attempt itself.
  if (subjectType === 'PLACEMENT_SPEAKING') return `/placement/${subjectId}/result?from=history`;
  return null;
}

export type ReportTone = 'wait' | 'done' | 'stop';

/** Title, explanation and tone of a report as the learner reads it. `now` is passed in so tests can fix it. */
export function reportOutcome(report: AiResultReport, now = Date.now()): { tone: ReportTone; title: string; text: string } {
  if (report.status === 'ACCEPTED') {
    const what = report.fault === 'FEEDBACK' ? 'Giáo viên xác nhận nhận xét của AI chưa phù hợp.' : 'Giáo viên xác nhận điểm AI chấm chưa đúng.';
    // The refund reaches the wallet through a queue a few seconds later, so it is announced, not claimed as done.
    const refund = report.refundedPoints > 0 ? ` ${report.refundedPoints} point sẽ được hoàn vào ví của bạn.` : '';
    return { tone: 'done', title: 'Báo cáo được chấp nhận', text: what + refund };
  }
  if (report.status === 'DISMISSED') {
    return { tone: 'stop', title: 'Báo cáo không được chấp nhận', text: 'Giáo viên đã xem lại và giữ nguyên kết quả AI chấm.' };
  }
  const due = report.dueAt ? new Date(report.dueAt).getTime() : NaN;
  const text = Number.isNaN(due)
    ? 'Giáo viên sẽ xem lại bài và trả lời bạn.'
    : due > now
      ? `Giáo viên sẽ trả lời trước ${dateTimeText(report.dueAt)}.`
      : 'Đã quá thời hạn dự kiến, giáo viên sẽ sớm trả lời bạn.';
  return { tone: 'wait', title: 'Đang chờ giáo viên xem', text };
}

/** Status chip of a report in the list. */
export const STATUS_LABEL: Record<AiResultReport['status'], string> = {
  PENDING: 'Đang chờ',
  ACCEPTED: 'Đã chấp nhận',
  DISMISSED: 'Không chấp nhận',
};
