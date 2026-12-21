import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { StatusBarStrip } from '@/src/components/ui/band-status-bar';
import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Text } from '@/src/components/ui/text';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

import { getWritingSubmission, type WritingSubmission } from '../../api/writing';
import { AiResultReportPanel } from '@/src/features/ai-report/report-panel';
import { formatClock } from '../../model/clock';
import { GRADING_POLL_MAX_READS, GRADING_POLL_MS, writingNotice } from '../../model/writing-status';
import { loadResultContext, roundBand } from '../../model/writing-text';
import { BandScore, SkillBand } from '../../components/skill-band';
import { leaveToCatalog } from '../../components/test-shell';
import { ExaminerFallbackActions } from '../../grading/examiner-fallback-actions';
import { ExaminerResultView } from './examiner-result';
import { WritingResultDetail } from './writing-result-detail';

const CATALOG = '/practice/catalog/writing';
const CONTENT_PADDING = 16;

/** The result of a Writing submission: AI grade, teacher review, or the state while it is still being graded. */
export function WritingResultScreen({ submissionId }: { submissionId: string }) {
  const client = useQueryClient();
  const submission = useQuery({
    queryKey: ['practice', 'writing-submission', submissionId],
    queryFn: ({ signal }) => getWritingSubmission(submissionId, signal),
    // Only GRADING moves on by itself; PAYMENT_PENDING waits for the learner, so polling it would never end.
    refetchInterval: (query) => (query.state.data?.status === 'GRADING' && query.state.dataUpdateCount < GRADING_POLL_MAX_READS ? GRADING_POLL_MS : false),
  });
  const context = useQuery({ queryKey: ['practice', 'writing-context', submissionId], queryFn: () => loadResultContext(submissionId), staleTime: Infinity });
  const status = submission.data?.status;
  useEffect(() => {
    if (status !== 'GRADED') return;
    void client.invalidateQueries({ queryKey: ['practice', 'progress'] });
    void client.invalidateQueries({ queryKey: ['practice', 'catalog'] });
    void client.invalidateQueries({ queryKey: ['practice', 'history'] });
    // The grade took points: the balance shown elsewhere in the app is read again.
    void client.invalidateQueries({ queryKey: ['access'] });
  }, [client, status]);

  if (submission.isPending) return <View className="flex-1 items-center justify-center bg-canvas"><ActivityIndicator color={colors.accent} /><Text className="mt-2 text-sm text-muted">Đang tải kết quả chấm bài…</Text></View>;
  if (!submission.data) {
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title="Kết quả Writing" fallbackHref={CATALOG} />
        <EmptyState title="Chưa tải được kết quả" message={safeErrorMessage(submission.error, 'Chưa tải được kết quả. Vui lòng thử lại.')} mood="oops" action={<Button label="Thử lại" variant="secondary" onPress={() => void submission.refetch()} />} />
      </View>
    );
  }
  const data = submission.data;
  const title = context.data?.title ?? 'Bài Writing';
  if (data.status === 'AWAITING_EXAMINER' && !data.examinerFallbackAvailable) return <ExaminerResultView submission={data} submissionId={submissionId} title={title} />;
  if (data.status === 'GRADING') {
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title="Kết quả Writing" fallbackHref={CATALOG} />
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <ActivityIndicator size="large" color={colors.accent} />
          <Text weight="extrabold" className="text-center text-lg text-ink">AI đang chấm bài viết</Text>
          <Text className="text-center text-sm text-muted">Thường mất vài chục giây. Bạn có thể rời màn hình, kết quả sẽ có trong Lịch sử làm bài.</Text>
          <Button label="Kiểm tra lại" variant="secondary" loading={submission.isRefetching} onPress={() => void submission.refetch()} />
        </View>
      </View>
    );
  }
  const notice = writingNotice(data);
  if (data.status !== 'GRADED') {
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title="Kết quả Writing" fallbackHref={CATALOG} />
        <EmptyState
          title={notice?.title ?? 'Bài viết chưa có điểm'}
          message={notice?.message ?? 'Bài này chưa được chấm xong. Point chỉ bị trừ khi chấm thành công.'}
          mood="oops"
          action={data.examinerFallbackAvailable ? (
            <View className="w-full gap-2">
              <ExaminerFallbackActions
                submissionId={submissionId}
                skill="WRITING"
                onRetry={data.status === 'FAILED' && context.data?.retryPath ? () => router.replace(context.data!.retryPath as never) : undefined}
                onSent={() => { void client.invalidateQueries({ queryKey: ['practice'] }); void client.invalidateQueries({ queryKey: ['access'] }); }}
              />
              <Button label="Về danh mục Writing" variant="ghost" onPress={() => leaveToCatalog(CATALOG)} />
            </View>
          ) : notice?.canRetry
            ? <Button label="Thử lại" loading={submission.isRefetching} onPress={() => void submission.refetch()} />
            : <Button label="Về danh mục Writing" variant="secondary" onPress={() => leaveToCatalog(CATALOG)} />}
        />
      </View>
    );
  }
  return <Graded submission={data} submissionId={submissionId} title={title} seconds={context.data?.seconds ?? null} limit={context.data?.timeLimitSeconds ?? null} retryPath={context.data?.retryPath ?? null} />;
}

function Graded({ submission, submissionId, title, seconds, limit, retryPath }: { submission: WritingSubmission; submissionId: string; title: string; seconds: number | null; limit: number | null; retryPath: string | null }) {
  const scroll = useRef<ScrollViewInstance>(null);
  const contentY = useRef(0);
  const bands = (submission.criteria ?? []).map((item) => item.band);
  const band = submission.overallBand ?? roundBand(bands);

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 40 }}>
        <SkillBand color={colors.skill.writing} title="Kết quả Writing" subtitle={title} fallbackHref={CATALOG}>
          <BandScore
            label="Band Score · AI chấm"
            value={band.toFixed(1)}
            formula={bands.length ? `(${bands.map((value) => value.toFixed(1)).join(' + ')}) / ${bands.length} = ${(bands.reduce((a, c) => a + c, 0) / bands.length).toFixed(2)} → ${band.toFixed(1)}` : undefined}
            extra={seconds !== null ? <View className="mt-2 flex-row items-center gap-1 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}><Clock size={13} color="#ffffff" /><Text weight="bold" className="text-xs" style={{ color: '#ffffff' }}>{formatClock(seconds)}{limit ? ` / ${formatClock(limit)}` : ''}</Text></View> : null}
          />
        </SkillBand>
        <View style={{ padding: CONTENT_PADDING }} onLayout={(event) => { contentY.current = event.nativeEvent.layout.y; }}>
          <WritingResultDetail
            submission={submission}
            submissionId={submissionId}
            onScrollTo={(y) => scroll.current?.scrollTo({ y: contentY.current + CONTENT_PADDING + y, animated: true })}
            onRewrite={() => router.replace((retryPath ?? CATALOG) as never)}
            report={<AiResultReportPanel subjectType="WRITING_SUBMISSION" subjectId={submissionId} />}
          />
        </View>
      </ScrollView>
      <StatusBarStrip color={colors.skill.writing} />
    </View>
  );
}
