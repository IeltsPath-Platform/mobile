import { router } from 'expo-router';
import { Alert } from 'react-native';

import { safeErrorMessage } from '@/src/lib/error-message';

import { isPlacementAttempt } from './api';
import { subjectRoute } from './view';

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
      if (await isPlacementAttempt(attemptId)) {
        router.push({ pathname: '/placement/[attemptId]/result', params: { attemptId, from: 'history' } } as never);
      } else {
        Alert.alert('Xem trên trang web', 'Bài viết này thuộc một bài thi trên trang web IELTSPath. Hãy mở trang web để xem lại bài.');
      }
    } catch (cause) {
      Alert.alert('Chưa mở được bài', safeErrorMessage(cause, 'Chưa mở được bài này. Vui lòng thử lại.'));
    }
    return;
  }
  router.push({ pathname: '/practice/history', params: { tab: 'reports' } } as never);
}
