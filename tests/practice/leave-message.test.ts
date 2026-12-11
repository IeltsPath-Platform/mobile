import { describe, expect, it } from 'vitest';

import { leaveTestMessage } from '../../src/features/practice/model/leave-message';

const state = { failed: 0, placement: false, timed: false };

describe('the message shown before leaving a test', () => {
  it('only promises the saved answers in practice mode', () => {
    expect(leaveTestMessage(state)).toBe('Đáp án đã được lưu. Bạn có thể quay lại làm tiếp từ tab Hôm nay.');
  });

  it('says the clock keeps running in exam mode', () => {
    expect(leaveTestMessage({ ...state, timed: true })).toContain('Đồng hồ vẫn chạy');
  });

  it('warns that the rest of an exam recording is lost', () => {
    expect(leaveTestMessage({ ...state, timed: true, audioPlaying: true })).toContain('phần còn lại không nghe lại được');
  });

  it('sends a placement test back to its own screen', () => {
    expect(leaveTestMessage({ ...state, timed: true, placement: true })).toContain('màn Kiểm tra trình độ');
  });

  it('puts answers that are not saved yet before anything else', () => {
    expect(leaveTestMessage({ failed: 2, placement: false, timed: true, audioPlaying: true })).toMatch(/^2 câu chưa lưu được/);
  });
});
