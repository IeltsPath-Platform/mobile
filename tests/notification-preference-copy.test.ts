import { describe, expect, it } from 'vitest';

import { preferenceCopy } from '@/src/features/notifications/preference-copy';

describe('notification preference copy', () => {
  it('shows the overdue-grading switch to learners, since the notice is sent to the learner', () => {
    expect(preferenceCopy('assessment.grading-overdue.v1').group).toBe('learning');
  });

  it('keeps examiner queue reminders in the examiner group', () => {
    expect(preferenceCopy('assessment.grading-requested.v1').group).toBe('examiner');
    expect(preferenceCopy('assessment.grading-due-soon.v1').group).toBe('examiner');
  });

  it('labels an unknown type plainly instead of showing the event code', () => {
    expect(preferenceCopy('x.unknown.v1')).toMatchObject({ title: 'Thông báo khác', group: 'other' });
  });
});
