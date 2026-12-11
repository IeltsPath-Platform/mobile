import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { AlignLeft, BookOpenCheck, Clock, FileCheck2, FileText, Gauge, Highlighter, Link2, ListOrdered, PenLine, Repeat2, ScrollText, SpellCheck, Type } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { StatusBarStrip } from '@/src/components/ui/band-status-bar';
import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Text } from '@/src/components/ui/text';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

import { getWritingSubmission, type WritingCorrection, type WritingCriterion, type WritingSubmission } from '../../api/writing';
import { AiResultReportPanel } from '@/src/features/ai-report/report-panel';
import { Sheet } from '@/src/components/ui/sheet';
import { mapKnowledgeJudgments, mapStudyPoints } from '../../model/essay-mappers';
import { correctedEssay, errorNames, markEssay, segmentAt } from '../../model/writing-result-model';
import { formatClock } from '../../model/clock';
import { GRADING_POLL_MAX_READS, GRADING_POLL_MS, writingNotice } from '../../model/writing-status';
import { loadResultContext, lowestIndex, measureEssay, roundBand } from '../../model/writing-text';
import { BandScore, SkillBand } from '../../components/skill-band';
import { leaveToCatalog } from '../../components/test-shell';
import { ExaminerFallbackActions } from '../../grading/examiner-fallback-actions';
import { ExaminerResultView } from './examiner-result';
import { CriterionMeter, Note, Summary, StatTile } from '../../components/result-blocks';
import { Card, Collapsible, CorrectionCard, Quote, DataChecksView, NextSteps, Priorities, RevisionSummary, TaskChecksView, categoryOf } from './writing-blocks';

const CATALOG = '/practice/catalog/writing';
const CRITERIA: Record<string, { name: string; meaning: string }> = {
  TA: { name: 'Task Achievement', meaning: 'Hoàn thành yêu cầu đề bài' },
  TR: { name: 'Task Response', meaning: 'Đáp ứng yêu cầu đề bài' },
  CC: { name: 'Coherence & Cohesion', meaning: 'Mạch lạc và liên kết' },
  LR: { name: 'Lexical Resource', meaning: 'Vốn từ vựng' },
  GRA: { name: 'Grammatical Range & Accuracy', meaning: 'Ngữ pháp' },
};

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
  const essayY = useRef(0);
  const contentY = useRef(0);
  const [picked, setPicked] = useState<WritingCorrection | null>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  const criteria = submission.criteria ?? [];
  const corrections = useMemo(() => submission.corrections ?? [], [submission.corrections]);
  const groups = useMemo(() => submission.errorGroups ?? [], [submission.errorGroups]);
  const essay = submission.essayText ?? '';
  const bands = criteria.map((item) => item.band);
  const worst = bands.length ? lowestIndex(bands) : -1;
  const band = submission.overallBand ?? roundBand(bands);
  const metrics = useMemo(() => measureEssay(essay), [essay]);
  const segments = useMemo(() => markEssay(essay, corrections), [essay, corrections]);
  const names = useMemo(() => errorNames(corrections, groups), [corrections, groups]);
  const groupOf = useMemo(() => new Map(groups.map((group) => [group.errorCode, group])), [groups]);
  const corrected = useMemo(() => correctedEssay(essay, corrections), [essay, corrections]);
  const studyPoints = useMemo(() => mapStudyPoints(submission.studyPoints), [submission.studyPoints]);
  const judgments = useMemo(() => mapKnowledgeJudgments(submission.taskKnowledgePointJudgments), [submission.taskKnowledgePointJudgments]);
  const legend = [...new Map(corrections.map((item) => [categoryOf(item.category).label, categoryOf(item.category)])).values()];

  const showExcerpt = (excerpt: string) => {
    const segment = segmentAt(segments, essay, excerpt);
    if (!segment) return;
    setFocusAt(segment.start);
    scroll.current?.scrollTo({ y: Math.max(0, contentY.current + essayY.current - 12), animated: true });
  };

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
        <View style={{ padding: 16, gap: 14 }} onLayout={(event) => { contentY.current = event.nativeEvent.layout.y; }}>

        <Card title="Điểm từng tiêu chí" Icon={Gauge} right={<Text className="text-xs text-muted">Thang 0–9</Text>}>
          {criteria.map((item, index) => <CriterionMeter key={item.code} name={CRITERIA[item.code]?.name ?? item.code} meaning={CRITERIA[item.code]?.meaning} band={item.band} weakest={index === worst} />)}
          <Text className="mt-1 text-xs leading-5 text-muted">Điểm từng tiêu chí do AI chấm (thang 0–9) theo band descriptor của IELTS.</Text>
          {submission.summary ? <View className="mt-3"><Summary text={submission.summary} /></View> : null}
        </Card>

        <View className="flex-row gap-3">
          <View className="flex-1"><Button label="Bài đã chấm" icon={<BookOpenCheck size={16} color={colors.onAccent} />} onPress={() => scroll.current?.scrollTo({ y: contentY.current + essayY.current, animated: true })} /></View>
          <View className="flex-1"><Button label="Viết lại" variant="secondary" icon={<PenLine size={16} color={colors.accentDeep} />} onPress={() => router.replace((retryPath ?? CATALOG) as never)} /></View>
        </View>

        <Priorities priorities={submission.priorities ?? []} onShow={showExcerpt} />
        {submission.revision ? <RevisionSummary revision={submission.revision} names={names} /> : null}

        <Card title="Số đo tự động từ bài viết" Icon={ListOrdered}>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            <StatTile Icon={Type} label="Số từ" value={String(metrics.words)} />
            <StatTile Icon={AlignLeft} label="Số đoạn" value={String(metrics.paragraphs)} />
            <StatTile Icon={ScrollText} label="Từ/câu" value={String(metrics.wordsPerSentence)} />
            <StatTile Icon={Link2} label="Từ nối" value={String(metrics.linkingTotal)} note={metrics.linking.slice(0, 3).map((item) => `${item.word} ×${item.count}`).join(' · ') || 'chưa dùng từ nối'} />
            <StatTile Icon={Repeat2} label="Lặp nhiều nhất" value={metrics.mostRepeated ? `${metrics.mostRepeated.word} ×${metrics.mostRepeated.count}` : '—'} />
          </View>
        </Card>

        <Collapsible title="Nhận xét từng tiêu chí" count={criteria.length} Icon={FileCheck2} initiallyOpen>
          <View className="gap-3">{criteria.map((item, index) => <CriterionDetail key={item.code} item={item} worst={index === worst} limits={(submission.bandLimits ?? []).filter((limit) => limit.criterion === item.code).map((limit) => limit.message)} />)}</View>
        </Collapsible>

        {submission.dataChecks ? <DataChecksView checks={submission.dataChecks} onShow={showExcerpt} /> : null}
        {submission.taskChecks ? <TaskChecksView checks={submission.taskChecks} onShow={showExcerpt} /> : null}

        <View onLayout={(event) => { essayY.current = event.nativeEvent.layout.y; }}>
          <Card title="Bài viết đã được đánh dấu" Icon={Highlighter}>
            {legend.length ? (
              <View className="mb-2 flex-row flex-wrap gap-1.5">
                {legend.map((look) => <View key={look.label} className="rounded-full px-2 py-0.5" style={{ backgroundColor: look.soft }}><Text weight="bold" className="text-[11px]" style={{ color: look.color }}>{look.label}</Text></View>)}
              </View>
            ) : null}
            {corrections.length ? <Text className="mb-2 text-xs text-muted">Chạm vào chỗ được tô màu để xem lỗi và cách sửa.</Text> : null}
            {essay ? (
              <Text className="text-base leading-7 text-ink">
                {segments.map((segment) => {
                  if (!segment.correction) return <Text key={segment.start} style={focusAt === segment.start ? { backgroundColor: colors.accentSoft } : undefined}>{segment.text}</Text>;
                  const look = categoryOf(segment.correction.category);
                  const correction = segment.correction;
                  return (
                    <Text key={segment.start} suppressHighlighting onPress={() => setPicked(correction)} style={{ backgroundColor: focusAt === segment.start ? colors.accentSoft : look.soft, color: look.color, textDecorationLine: 'underline', textDecorationStyle: correction.certainty === 'SUGGESTION' ? 'dotted' : 'solid' }}>
                      {segment.text}
                    </Text>
                  );
                })}
              </Text>
            ) : <Text className="text-sm text-muted">Không còn bản bài viết để hiển thị.</Text>}
          </Card>
        </View>

        {corrections.length ? (
          <Collapsible title="Các lỗi cần sửa" count={corrections.length} Icon={SpellCheck} initiallyOpen>
            <View className="gap-3">{corrections.map((item, index) => <CorrectionCard key={`${item.excerpt}-${index}`} item={item} group={item.errorCode ? groupOf.get(item.errorCode) : undefined} />)}</View>
          </Collapsible>
        ) : null}

        {corrected.some((segment) => segment.changed) ? (
          <Collapsible title="Đọc bản đã sửa" Icon={BookOpenCheck}>
            <Text className="text-base leading-7 text-ink">
              {corrected.map((segment, index) => <Text key={index} style={segment.changed ? { color: colors.success, textDecorationLine: 'underline', fontWeight: '700' } : undefined}>{segment.text}</Text>)}
            </Text>
          </Collapsible>
        ) : null}

        <NextSteps points={studyPoints} judgments={judgments} submissionId={submissionId} />
        <AiResultReportPanel subjectType="WRITING_SUBMISSION" subjectId={submissionId} />

        {submission.sampleAnswer ? (
          <Collapsible title="Xem bài mẫu" Icon={FileText}>
            <Text className="text-base leading-7 text-ink">{submission.sampleAnswer.replace(/\*\*/g, '')}</Text>
          </Collapsible>
        ) : null}
        </View>
      </ScrollView>
      <StatusBarStrip color={colors.skill.writing} />

      <Sheet visible={picked !== null} onClose={() => setPicked(null)} title="Lỗi trong bài">
        {picked ? <CorrectionCard item={picked} group={picked.errorCode ? groupOf.get(picked.errorCode) : undefined} /> : null}
      </Sheet>
    </View>
  );
}

function CriterionDetail({ item, worst, limits }: { item: WritingCriterion; worst: boolean; limits: string[] }) {
  const info = CRITERIA[item.code] ?? { name: item.code, meaning: '' };
  return (
    <View className="gap-2.5 rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
      <View className="flex-row items-center gap-3">
        <View className="h-12 w-12 items-center justify-center rounded-2xl" style={{ backgroundColor: worst ? colors.dangerSoft : colors.surfaceTint }}><Text weight="black" className="text-lg text-ink" style={{ fontVariant: ['tabular-nums'] }}>{item.band.toFixed(1)}</Text></View>
        <View className="flex-1">
          <Text weight="extrabold" className="text-base text-ink">{info.name}</Text>
          <Text className="text-xs text-muted">{info.meaning}{worst ? <Text weight="bold" className="text-xs" style={{ color: colors.danger }}>{info.meaning ? ' · ' : ''}thấp nhất</Text> : null}</Text>
        </View>
      </View>
      {limits.length ? <Note kind="improve" label="Giới hạn band" items={limits} /> : null}
      <Note kind="good" items={item.strengths} />
      <Note kind="improve" items={item.improvements} />
      {item.evidence?.length ? <View><Text weight="extrabold" className="text-[13px] text-muted">Trích từ bài của bạn</Text>{item.evidence.map((text) => <Quote key={text} text={text} />)}</View> : null}
      {item.nextBand ? <Note kind="next" label={`Để lên band ${item.nextBand.band.toFixed(1)}`} text={item.nextBand.descriptor} /> : null}
      {item.descriptor ? <Text className="text-xs leading-5 text-muted"><Text weight="bold" className="text-xs text-muted">Mô tả band này: </Text>{item.descriptor}</Text> : null}
    </View>
  );
}
