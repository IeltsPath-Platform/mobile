import { describe, expect, it } from 'vitest';

import { GRADING_POLL_MAX_READS, GRADING_POLL_MS, writingNotice } from '../../src/features/practice/model/writing-status';

describe('writing grade states', () => {
  it('says why a background grade failed', () => {
    expect(writingNotice({ status: 'FAILED', failureCode: 'DAILY_LIMIT_REACHED' })?.message).toContain('hết lượt chấm bài hôm nay');
    expect(writingNotice({ status: 'FAILED', failureCode: 'GRADING_ABANDONED' })?.message).toContain('gián đoạn');
    expect(writingNotice({ status: 'FAILED', failureCode: 'LLM_UNAVAILABLE' })?.message).toContain('đang bận');
    expect(writingNotice({ status: 'FAILED' })?.canRetry).toBe(false);
  });

  it('lets a pending payment be retried by reading the essay again', () => {
    const short = writingNotice({ status: 'PAYMENT_PENDING', code: 'INSUFFICIENT_POINTS' });
    expect(short?.canRetry).toBe(true);
    expect(short?.message).toContain('Nạp thêm point');
    expect(writingNotice({ status: 'PAYMENT_PENDING', code: 'PAYMENT_UNAVAILABLE' })?.message).toContain('sau ít phút');
  });

  it('has nothing to say about a graded or grading essay', () => {
    expect(writingNotice({ status: 'GRADED' })).toBeNull();
    expect(writingNotice({ status: 'GRADING' })).toBeNull();
  });

  it('waits longer than the server takes to give up on a grade', () => {
    // Two runs with a 120 s lease each.
    expect((GRADING_POLL_MS * GRADING_POLL_MAX_READS) / 1000).toBeGreaterThan(2 * 120);
  });
});
