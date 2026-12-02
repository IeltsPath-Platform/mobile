import { router } from 'expo-router';
import { Alert } from 'react-native';

import { placementApi } from '@/src/features/placement/api';
import { ApiError } from '@/src/lib/api-client';
import { safeErrorMessage } from '@/src/lib/error-message';

import { subjectRoute } from '../model/ai-report-view';

type Reported = { subjectType?: string | null; subjectId?: string | null; attemptId?: string | null };

/**
 * Opens the result a report is about. An essay of a test opens the placement report when the attempt is a placement test;
 * other tests (topic and course tests) exist only on the web. Their placement report answers 404, which the report
 * screen would read as "still grading", so the attempt is checked first.
 */
export async function openReportedResult(reported: Reported) {
  const route = subjectRoute(reported.subjectType, reported.subjectId);
  if (route) {
    router.push(route as never);
    return;
  }
  const attemptId = reported.attemptId;
  if (reported.subjectType === 'ASSESSMENT_ESSAY' && attemptId) {
    try {
      await placementApi.result(attemptId);
      router.push({ pathname: '/placement/[attemptId]/result', params: { attemptId, from: 'history' } } as never);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) {
        Alert.alert('Xem trên trang web', 'Bài viết này thuộc một bài thi trên trang web IELTSPath. Hãy mở trang web để xem lại bài.');
      } else {
        Alert.alert('Chưa mở được bài', safeErrorMessage(cause, 'Chưa mở được bài này. Vui lòng thử lại.'));
      }
    }
    return;
  }
  router.push({ pathname: '/practice/history', params: { tab: 'reports' } } as never);
}
