import { AlignLeft, BookOpenCheck, FileCheck2, FileText, Gauge, Highlighter, Link2, ListOrdered, PenLine, Repeat2, ScrollText, SpellCheck, Type } from 'lucide-react-native';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/button';
import { Sheet } from '@/src/components/ui/sheet';
import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import type { WritingCorrection, WritingCriterion, WritingSubmission } from '../../api/writing';
import { CriterionMeter, Note, StatTile, Summary } from '../../components/result-blocks';
import { mapKnowledgeJudgments, mapStudyPoints } from '../../model/essay-mappers';
import { correctedEssay, errorNames, markEssay, segmentAt } from '../../model/writing-result-model';
import { lowestIndex, measureEssay } from '../../model/writing-text';
import { Card, categoryOf, Collapsible, CorrectionCard, DataChecksView, NextSteps, Priorities, Quote, RevisionSummary, TaskChecksView } from './writing-blocks';

const CRITERIA: Record<string, { name: string; meaning: string }> = {
  TA: { name: 'Task Achievement', meaning: 'Hoàn thành yêu cầu đề bài' },
  TR: { name: 'Task Response', meaning: 'Đáp ứng yêu cầu đề bài' },
  CC: { name: 'Coherence & Cohesion', meaning: 'Mạch lạc và liên kết' },
  LR: { name: 'Lexical Resource', meaning: 'Vốn từ vựng' },
  GRA: { name: 'Grammatical Range & Accuracy', meaning: 'Ngữ pháp' },
};

/** The grade of one essay, without the submission that carried it: a placement essay is not a practice submission. */
export type WritingGradeView = Omit<WritingSubmission, 'submissionId' | 'status'>;

/**
 * Everything the AI found in an essay, for practice and for the placement report. The screen around it owns the scrolling:
 * `onScrollTo` receives a height measured from the top of this detail. `submissionId` is null when the essay is not a
 * practice submission, which leaves out what was practised since. `report` is the box to report a wrong grade.
 */
export function WritingResultDetail({ submission, submissionId, onScrollTo, onRewrite, report }: { submission: WritingGradeView; submissionId: string | null; onScrollTo: (y: number) => void; onRewrite?: () => void; report?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  const essayY = useRef(0);
  const [picked, setPicked] = useState<WritingCorrection | null>(null);
  const [focusAt, setFocusAt] = useState<number | null>(null);
  const criteria = submission.criteria ?? [];
  const corrections = useMemo(() => submission.corrections ?? [], [submission.corrections]);
  const groups = useMemo(() => submission.errorGroups ?? [], [submission.errorGroups]);
  const essay = submission.essayText ?? '';
  const bands = criteria.map((item) => item.band);
  const worst = bands.length ? lowestIndex(bands) : -1;
  const metrics = useMemo(() => measureEssay(essay), [essay]);
  const segments = useMemo(() => markEssay(essay, corrections), [essay, corrections]);
  const names = useMemo(() => errorNames(corrections, groups), [corrections, groups]);
  const groupOf = useMemo(() => new Map(groups.map((group) => [group.errorCode, group])), [groups]);
  const corrected = useMemo(() => correctedEssay(essay, corrections), [essay, corrections]);
  const studyPoints = useMemo(() => mapStudyPoints(submission.studyPoints), [submission.studyPoints]);
  const judgments = useMemo(() => mapKnowledgeJudgments(submission.taskKnowledgePointJudgments), [submission.taskKnowledgePointJudgments]);
  const legend = [...new Map(corrections.map((item) => [categoryOf(item.category).label, categoryOf(item.category)])).values()];

  // The status bar strip covers the top of the scroll area, so the essay stops below it.
  const showEssay = () => onScrollTo(Math.max(0, essayY.current - top - 12));
  const showExcerpt = (excerpt: string) => {
    const segment = segmentAt(segments, essay, excerpt);
    if (!segment) return;
    setFocusAt(segment.start);
    showEssay();
  };

  return (
    <View style={{ gap: 14 }}>
      <Card title="Điểm từng tiêu chí" Icon={Gauge} right={<Text className="text-xs text-muted">Thang 0–9</Text>}>
        {criteria.map((item, index) => <CriterionMeter key={item.code} name={CRITERIA[item.code]?.name ?? item.code} meaning={CRITERIA[item.code]?.meaning} band={item.band} weakest={index === worst} />)}
        <Text className="mt-1 text-xs leading-5 text-muted">Điểm từng tiêu chí do AI chấm (thang 0–9) theo band descriptor của IELTS.</Text>
        {submission.summary ? <View className="mt-3"><Summary text={submission.summary} /></View> : null}
      </Card>

      <View className="flex-row gap-3">
        <View className="flex-1"><Button label="Bài đã chấm" icon={<BookOpenCheck size={16} color={colors.onAccent} />} onPress={showEssay} /></View>
        {onRewrite ? <View className="flex-1"><Button label="Viết lại" variant="secondary" icon={<PenLine size={16} color={colors.accentDeep} />} onPress={onRewrite} /></View> : null}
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
      {report}

      {submission.sampleAnswer ? (
        <Collapsible title="Xem bài mẫu" Icon={FileText}>
          <Text className="text-base leading-7 text-ink">{submission.sampleAnswer.replace(/\*\*/g, '')}</Text>
        </Collapsible>
      ) : null}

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
