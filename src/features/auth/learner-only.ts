import type { UserResponse } from './types';

/** The app is for learners; staff accounts (examiner, sales, author) use the web, where their screens are. */
export const LEARNER_ONLY_MESSAGE = 'Ứng dụng này dành cho học viên. Giáo viên và nhân viên vui lòng dùng bản web.';

/** Every learner API requires the CUSTOMER role, so an account without it could open the app but use nothing. */
export const isLearner = (user: Pick<UserResponse, 'roles'>) => user.roles.some((role) => role.name === 'CUSTOMER');

export class NotLearnerError extends Error {
  constructor() {
    super(LEARNER_ONLY_MESSAGE);
    this.name = 'NotLearnerError';
  }
}
