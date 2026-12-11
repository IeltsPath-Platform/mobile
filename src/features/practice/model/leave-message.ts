type LeaveState = {
  /** Answers the server has not accepted yet. */
  failed: number;
  placement: boolean;
  /** Exam mode: the server's clock keeps running while the learner is away. */
  timed: boolean;
  /** An exam recording is playing now; it plays once, so whatever is left of it is gone after leaving. */
  audioPlaying?: boolean;
};

/** What leaving a Listening or Reading test costs, said before the learner leaves. */
export function leaveTestMessage({ failed, placement, timed, audioPlaying = false }: LeaveState): string {
  if (failed > 0) return `${failed} câu chưa lưu được do lỗi kết nối. Rời bây giờ có thể mất các đáp án này; hãy kiểm tra mạng trước.`;
  const place = placement ? 'màn Kiểm tra trình độ' : 'tab Hôm nay';
  if (audioPlaying) return `Bài nghe chỉ phát một lần: rời bây giờ thì phần còn lại không nghe lại được, và đồng hồ vẫn chạy. Đáp án đã được lưu để làm tiếp từ ${place}.`;
  if (timed) return `Đồng hồ vẫn chạy khi bạn rời bài. Đáp án đã được lưu, bạn có thể quay lại làm tiếp từ ${place}.`;
  return `Đáp án đã được lưu. Bạn có thể quay lại làm tiếp từ ${place}.`;
}
