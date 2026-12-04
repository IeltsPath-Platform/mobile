import { router } from 'expo-router';

import { listExaminerReviews } from '@/src/features/practice/api/examiner-reviews';
import { getMyGradingJobs } from '@/src/features/practice/api/grading-jobs';
import { reviewRoute } from '@/src/features/practice/model/examiner-reviews-view';

const TEACHER_TAB = { pathname: '/practice/history', params: { tab: 'teacher' } } as const;
/** The answer is looked for among the newest sent answers only; an old notice falls back to the list. */
const MAX_PAGES = 5;

/**
 * The result screen of the answer a grading job reviewed, or null when it cannot be found. The notice names only the job:
 * the job gives the review id, and the learner's sent answers give the answer under that review.
 */
export async function findTeacherReviewRoute(gradingJobId: string) {
  const job = (await getMyGradingJobs()).find((item) => item.id === gradingJobId);
  if (!job?.reviewSubmissionId) return null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const result = await listExaminerReviews(page);
    const item = result.items.find((row) => row.reviewSubmissionId === job.reviewSubmissionId);
    if (item) return reviewRoute(item);
    if (!result.hasNext) break;
  }
  return null;
}

/** Opens the answer an examiner graded (or is late with); the teacher reviews list when it cannot be found. */
export async function openTeacherReview(gradingJobId: string | null | undefined) {
  let route: string | null = null;
  try {
    if (gradingJobId) route = await findTeacherReviewRoute(gradingJobId);
  } catch {
    route = null;
  }
  router.push((route ?? TEACHER_TAB) as never);
}
