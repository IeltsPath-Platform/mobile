import { describe, expect, it } from 'vitest';

import { isLearner, LEARNER_ONLY_MESSAGE, NotLearnerError } from '../src/features/auth/learner-only';

const role = (name: string) => ({ id: name, name, description: null, createdAt: '', updatedAt: '' });

describe('learner-only app', () => {
  it('lets in any account that has the learner role, staff ones included', () => {
    expect(isLearner({ roles: [role('CUSTOMER')] })).toBe(true);
    expect(isLearner({ roles: [role('ADMIN'), role('CUSTOMER')] })).toBe(true);
  });

  it('keeps out accounts without it', () => {
    expect(isLearner({ roles: [role('EXAMINER')] })).toBe(false);
    expect(isLearner({ roles: [role('SALES_STAFF'), role('CONTENT_AUTHOR')] })).toBe(false);
    expect(isLearner({ roles: [] })).toBe(false);
  });

  it('explains why in Vietnamese', () => {
    expect(new NotLearnerError().message).toBe(LEARNER_ONLY_MESSAGE);
  });
});
