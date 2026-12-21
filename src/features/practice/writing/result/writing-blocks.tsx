import { useQuery } from '@tanstack/react-query';
import { ChartBar, ChevronDown, ChevronUp, CircleCheck, CircleX, ExternalLink, Footprints, History, ListChecks, Locate, Target, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';
import { safeErrorMessage } from '@/src/lib/error-message';

import { FixPair, IconTile, isDark, Note, StepNumber } from '../../components/result-blocks';
import { WEB_APP_URL, practiseKnowledgePointOnWeb } from '../../api/learning-links';
import { getPracticeSinceEssay } from '../../api/history';
import type { WritingCorrection, WritingDataChecks, WritingErrorGroup, WritingPriority, WritingRevision, WritingTaskChecks } from '../../api/writing';
import { certaintyOf } from '../../model/writing-result-model';
import { buildNextSteps } from '../../model/writing-study-steps';
import type { EssayKnowledgeJudgment, EssayStudyPoint } from '../../model/types';

type Look = { label: string; color: string; soft: string };
// Each category with a light and a dark pair: the soft fill sits behind essay text, so it must stay dark in dark mode.
const CATEGORY: Record<string, { label: string; light: [string, string]; dark: [string, string] }> = {
  GRAMMAR: { label: 'Ngữ pháp', light: ['#e03131', '#ffe3e3'], dark: ['#ff8787', '#3a2328'] },
  VOCABULARY: { label: 'Từ vựng', light: ['#7048e8', '#ede7ff'], dark: ['#b197fc', '#2a2540'] },
  SPELLING_NUMBER: { label: 'Chính tả & số', light: ['#7048e8', '#ede7ff'], dark: ['#b197fc', '#2a2540'] },
  COHERENCE: { label: 'Mạch lạc', light: ['#1c7ed6', '#dbeafe'], dark: ['#74c0fc', '#183349'] },
  TASK: { label: 'Nội dung', light: ['#e67700', '#fff1dc'], dark: ['#ffc078', '#3a2c1c'] },
};
const FALLBACK = { label: 'Khác', light: ['#e67700', '#fff1dc'], dark: ['#ffc078', '#3a2c1c'] } as const;
/** Read at render: follows the theme. */
export const categoryOf = (category: string | undefined): Look => {
  const entry = CATEGORY[category ?? ''] ?? FALLBACK;
  const [color, soft] = isDark() ? entry.dark : entry.light;
  return { label: entry.label, color, soft };
};

type Mark = { Icon?: LucideIcon };

function Heading({ title, Icon, children }: Mark & { title: string; children?: ReactNode }) {
  return (
    <View className="flex-1 flex-row items-center gap-2.5">
      {Icon ? <IconTile Icon={Icon} /> : null}
      <Text accessibilityRole="header" weight="black" className="flex-1 text-[17px] leading-6 text-ink">{title}{children}</Text>
    </View>
  );
}

const CARD_BORDER = () => ({ borderWidth: 1.5, borderColor: colors.line, borderBottomWidth: 3.5, borderBottomColor: colors.edge });

/** A result section: an icon tile in the section's colour, a heading, then its content. */
export function Card({ title, children, right, Icon }: Mark & { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View className="rounded-3xl bg-surface p-4" style={CARD_BORDER()}>
      {title ? <View className="mb-3 flex-row items-center justify-between gap-2"><Heading title={title} Icon={Icon} />{right}</View> : null}
      {children}
    </View>
  );
}

/** A collapsible block, so the long result reads as a list of headings on a phone. */
export function Collapsible({ title, count, initiallyOpen = false, children, Icon }: Mark & { title: string; count?: number; initiallyOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View className="overflow-hidden rounded-3xl bg-surface" style={CARD_BORDER()}>
      <Pressable onPress={() => setOpen((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded: open }} className="min-h-16 flex-row items-center gap-2 px-4 py-3 active:bg-canvas">
        <Heading title={title} Icon={Icon}>{count !== undefined ? <Text weight="bold" className="text-sm text-muted">  {count}</Text> : null}</Heading>
        <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: colors.canvas }}>{open ? <ChevronUp size={18} color={colors.muted} /> : <ChevronDown size={18} color={colors.muted} />}</View>
      </Pressable>
      {open ? <View className="px-4 pb-4">{children}</View> : null}
    </View>
  );
}

/** A quoted excerpt of the essay; tapping it shows that place in the marked essay. */
export function Quote({ text, onShow }: { text: string; onShow?: (excerpt: string) => void }) {
  return (
    <Pressable disabled={!onShow} onPress={() => onShow?.(text)} accessibilityRole={onShow ? 'button' : 'text'} accessibilityHint={onShow ? 'Xem trong bài viết' : undefined} className="mt-1.5 flex-row gap-2.5 self-stretch rounded-xl py-1.5 pr-2.5">
      <View className="w-1 rounded-full" style={{ backgroundColor: colors.muted }} />
      <Text className="flex-1 text-[15px] italic leading-6 text-ink">“{text}”</Text>
      {onShow ? <Locate size={15} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** "Luyện lỗi này": free practice on the knowledge point, opened on the website (the app has no learning path yet). */
export function PractiseButton({ knowledgePointId, label = 'Luyện lỗi này' }: { knowledgePointId?: string | null; label?: string }) {
  const [busy, setBusy] = useState(false);
  if (!knowledgePointId || !WEB_APP_URL) return null;
  const open = async () => {
    setBusy(true);
    try { await practiseKnowledgePointOnWeb(knowledgePointId); } catch (cause) { Alert.alert('Chưa mở được bài luyện', safeErrorMessage(cause, 'Hãy thử lại sau.')); } finally { setBusy(false); }
  };
  return (
    <Pressable onPress={() => void open()} disabled={busy} accessibilityRole="link" className="mt-2.5 min-h-11 flex-row items-center gap-1.5 self-start rounded-full px-3.5" style={{ backgroundColor: colors.accentSoft, opacity: busy ? 0.6 : 1 }}>
      <ExternalLink size={14} color={colors.accentDeep} />
      <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>{busy ? 'Đang mở…' : `${label} (web)`}</Text>
    </Pressable>
  );
}

export function Priorities({ priorities, onShow }: { priorities: WritingPriority[]; onShow: (excerpt: string) => void }) {
  if (!priorities.length) return null;
  return (
    <Card title={`Sửa ${priorities.length} điều này trước`} Icon={Target}>
      <View className="gap-3">
        {priorities.map((priority, index) => (
          <View key={`${priority.title}-${index}`} className="rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
            <View className="flex-row items-start gap-2.5">
              <StepNumber value={index + 1} />
              <Text weight="extrabold" className="flex-1 pt-0.5 text-base leading-6 text-ink">{priority.title}</Text>
            </View>
            <View className="mt-2 gap-2">
              {priority.explanation ? <Text className="text-[15px] leading-6 text-ink">{priority.explanation}</Text> : null}
              {priority.excerpts?.[0] ? <Quote text={priority.excerpts[0]} onShow={onShow} /> : null}
              <Note kind="fix" text={priority.action} />
            </View>
            <PractiseButton knowledgePointId={priority.practiceKnowledgePointId} />
          </View>
        ))}
      </View>
    </Card>
  );
}

export function RevisionSummary({ revision, names }: { revision: WritingRevision; names: Map<string, string> }) {
  const label = (code: string) => names.get(code) ?? code;
  const { fixedCodes, repeatedCodes, newCodes } = revision;
  if (fixedCodes.length + repeatedCodes.length + newCodes.length === 0) return null;
  return (
    <Card title="So với bài trước" Icon={History}>
      <View className="gap-2">
        {fixedCodes.length ? <View className="flex-row items-center gap-1.5"><CircleCheck size={14} color={colors.success} strokeWidth={2.4} /><Text weight="extrabold" className="text-[13px]" style={{ color: colors.success }}>Đã sửa {fixedCodes.length} dạng lỗi</Text></View> : null}
        {repeatedCodes.length ? <Note kind="why" label="Còn lặp lại" items={repeatedCodes.map(label)} /> : null}
        {newCodes.length ? <Note kind="improve" label="Lỗi mới" items={newCodes.map(label)} /> : null}
      </View>
    </Card>
  );
}

/** A yes/no check, with a mark and a tint, written out in words. */
function CheckLine({ ok, yes, no }: { ok: boolean | undefined; yes: string; no: string }) {
  if (ok === undefined) return null;
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <View className="flex-row items-center gap-2 rounded-xl px-3 py-2.5" style={{ backgroundColor: ok ? colors.successSoft : colors.dangerSoft }}>
      <Icon size={18} color={ok ? colors.success : colors.danger} />
      <Text weight="bold" className="flex-1 text-sm leading-5 text-ink">{ok ? yes : no}</Text>
    </View>
  );
}

export function DataChecksView({ checks, onShow }: { checks: WritingDataChecks; onShow: (excerpt: string) => void }) {
  const hasChecklist = [checks.hasOverview, checks.overviewAccurate, checks.hasPersonalOpinion].some((flag) => flag !== undefined);
  if (!checks.wrong.length && checks.correctCount === 0 && !hasChecklist) return null;
  return (
    <Card title="Số liệu so với biểu đồ" Icon={ChartBar}>
      <View className="gap-2">
        {checks.correctCount > 0 ? <CheckLine ok yes={`${checks.correctCount} câu số liệu đúng`} no="" /> : null}
        {checks.wrong.map((figure, index) => (
          <View key={`${figure.excerpt}-${index}`} className="rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
            <Text weight="extrabold" className="text-[11px] uppercase" style={{ color: colors.danger }}>Bạn viết</Text>
            <Quote text={figure.excerpt} onShow={onShow} />
            <Text weight="extrabold" className="mt-2.5 text-[11px] uppercase" style={{ color: colors.success }}>Biểu đồ cho thấy</Text>
            <Text weight="bold" className="mt-1 text-[15px] leading-6 text-ink">{figure.expected}</Text>
          </View>
        ))}
        {hasChecklist ? (
          <>
            <CheckLine ok={checks.hasOverview} yes="Có đoạn tổng quan" no="Chưa có đoạn tổng quan" />
            {checks.hasOverview !== false ? <CheckLine ok={checks.overviewAccurate} yes="Tổng quan nêu đúng xu hướng chính" no="Tổng quan chưa nêu đúng xu hướng chính" /> : null}
            <CheckLine ok={checks.hasPersonalOpinion === undefined ? undefined : !checks.hasPersonalOpinion} yes="Không có ý kiến cá nhân" no="Có ý kiến cá nhân (Task 1 chỉ mô tả số liệu)" />
          </>
        ) : null}
      </View>
    </Card>
  );
}

// Read at render: the theme colours change with dark mode.
const coverageOf = (addressed: string) => (
  addressed === 'FULL' ? { label: 'Đã trả lời đủ', color: colors.success, soft: colors.successSoft }
    : addressed === 'PARTIAL' ? { label: 'Mới trả lời một phần', color: colors.warning, soft: colors.warmSoft }
      : { label: 'Chưa trả lời', color: colors.danger, soft: colors.dangerSoft }
);
const ROLE = { INTRODUCTION: 'Mở bài', BODY: 'Thân bài', CONCLUSION: 'Kết bài' } as const;

export function TaskChecksView({ checks, onShow }: { checks: WritingTaskChecks; onShow: (excerpt: string) => void }) {
  const parts = checks.questionParts ?? [];
  const outline = checks.outline ?? [];
  const position = checks.position;
  const showsPosition = position?.required === true;
  if (!parts.length && !outline.length && !showsPosition && !checks.noConclusion) return null;
  return (
    <Card title="Đề hỏi gì, bạn đã trả lời gì" Icon={ListChecks}>
      <View className="gap-2">
        {parts.map((part, index) => {
          const coverage = coverageOf(part.addressed);
          return (
            <View key={`${part.part}-${index}`} className="rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
              <Text weight="bold" className="text-[15px] leading-6 text-ink">{part.part}</Text>
              <View className="mt-1.5 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: coverage.soft }}>
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: coverage.color }} />
                <Text weight="bold" className="text-xs text-ink">{coverage.label}</Text>
              </View>
              {part.excerpt ? <Quote text={part.excerpt} onShow={onShow} /> : null}
            </View>
          );
        })}
        {showsPosition ? (
          <View>
            <CheckLine ok={position.stated} yes="Có nêu quan điểm" no="Đề hỏi ý kiến nhưng bài chưa nêu quan điểm rõ ràng" />
            {position.stated && position.excerpt ? <Quote text={position.excerpt} onShow={onShow} /> : null}
          </View>
        ) : null}
        {checks.inconsistentPosition ? <View><CheckLine ok={false} yes="" no="Quan điểm chưa nhất quán giữa các đoạn" />{position?.conflictExcerpt ? <Quote text={position.conflictExcerpt} onShow={onShow} /> : null}</View> : null}
        {checks.noConclusion ? <CheckLine ok={false} yes="" no="Chưa có đoạn kết bài" /> : null}
      </View>
      {outline.length ? (
        <View className="mt-4">
          <Text weight="extrabold" className="text-base text-ink">Dàn ý bài của bạn</Text>
          {outline.map((item, index) => (
            <View key={`${item.role}-${index}`} className="mt-2.5 flex-row gap-3">
              <View className="items-center">
                <View className="h-3 w-3 rounded-full" style={{ backgroundColor: item.developed ? colors.success : colors.warning, marginTop: 5 }} />
                {index < outline.length - 1 ? <View className="mt-1 w-0.5 flex-1" style={{ backgroundColor: colors.line }} /> : null}
              </View>
              <View className="flex-1 pb-1">
                <Text weight="extrabold" className="text-[13px] uppercase" style={{ color: colors.muted }}>{ROLE[item.role] ?? item.role} · <Text weight="extrabold" className="text-[13px]" style={{ color: item.developed ? colors.success : colors.warmShade }}>{item.developed ? 'đã triển khai' : 'chưa triển khai'}</Text></Text>
                <Text className="mt-0.5 text-[15px] leading-6 text-ink">{item.mainIdea}</Text>
                {item.excerpt ? <Quote text={item.excerpt} onShow={onShow} /> : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** One correction: what was written and the fix one above the other, then why, the rule, a similar example and practice. */
export function CorrectionCard({ item, group }: { item: WritingCorrection; group?: WritingErrorGroup }) {
  const look = categoryOf(item.category);
  const suggestion = certaintyOf(item) === 'SUGGESTION';
  const rule = item.fixHint ?? group?.fixHint;
  return (
    <View className="gap-2.5 rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
      <View className="flex-row flex-wrap items-center gap-1.5">
        <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: look.soft }}><Text weight="extrabold" className="text-[11px]" style={{ color: look.color }}>{look.label}</Text></View>
        {suggestion ? <View className="rounded-full px-2.5 py-0.5" style={{ backgroundColor: colors.surface }}><Text weight="bold" className="text-[11px] text-muted">Gợi ý</Text></View> : null}
      </View>
      {item.errorName ? <Text weight="extrabold" className="text-base leading-6 text-ink">{item.errorName}</Text> : null}
      <FixPair wrong={item.excerpt} right={item.suggestion} />
      <Note kind="why" text={item.reason} />
      <Note kind="rule" text={rule} />
      {group?.example ? (
        <Note kind="drill" label="Ví dụ tương tự">
          <Text className="mt-1 text-[15px] leading-6 text-ink"><Text style={{ textDecorationLine: 'line-through', color: colors.muted }}>{group.example.wrong}</Text>{'  →  '}<Text weight="bold">{group.example.right}</Text></Text>
        </Note>
      ) : null}
      <PractiseButton knowledgePointId={item.practiceKnowledgePointId ?? group?.practiceKnowledgePointId} />
    </View>
  );
}

/** What to study next from this essay, with how much of it was practised since (only for a practice submission, which has an id). */
export function NextSteps({ points, judgments, submissionId }: { points: EssayStudyPoint[]; judgments: EssayKnowledgeJudgment[]; submissionId: string | null }) {
  const { steps, passed, unassessed } = buildNextSteps(points, judgments);
  const targets = steps.flatMap((step) => (step.target ? [step.target] : []));
  const practised = useQuery({
    queryKey: ['practice', 'practised-since', submissionId, targets.join(',')],
    enabled: submissionId !== null && targets.length > 0,
    queryFn: ({ signal }) => getPracticeSinceEssay(submissionId!, targets, signal),
    select: (rows) => new Map(rows.map((row) => [row.knowledgePointId, row])),
  });
  if (!steps.length && !passed.length && !unassessed.length) return null;
  const practisable = steps.filter((step) => step.target);
  const done = practised.data ? practisable.filter((step) => practised.data.has(step.target!)).length : 0;
  return (
    <Card
      title="Nên học gì tiếp"
      Icon={Footprints}
      right={practised.data && practisable.length ? <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: colors.successSoft }}><Text weight="bold" className="text-xs text-ink">{done}/{practisable.length} đã luyện</Text></View> : undefined}>
      <Text className="text-sm leading-5 text-muted">{steps.length ? 'Xếp theo thứ tự nên làm trước, từ điểm yếu của bài này.' : 'Bài này không có điểm nào cần luyện thêm.'}</Text>
      <View className="mt-3 gap-3">
        {steps.map((step, index) => {
          const since = step.target ? practised.data?.get(step.target) : undefined;
          return (
            <View key={step.key} className="rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
              <View className="flex-row items-start gap-2.5">
                <StepNumber value={index + 1} />
                <View className="flex-1 pt-0.5">
                  <Text weight="extrabold" className="text-base leading-6 text-ink">{step.title}</Text>
                  {step.meta ? <Text className="text-xs text-muted">{step.meta}</Text> : null}
                </View>
              </View>
              {step.excerpt ? <Quote text={step.excerpt} /> : null}
              {step.reasons.map((reason) => <Text key={reason} className="mt-2 text-[15px] leading-6 text-ink">{reason}</Text>)}
              {since ? (
                <View className="mt-2 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: colors.successSoft }}>
                  <CircleCheck size={13} color={colors.success} />
                  <Text weight="bold" className="text-xs text-ink">Đã luyện {since.attempts} lần{since.lastTotalCount ? ` · lần gần nhất ${since.lastCorrectCount ?? 0}/${since.lastTotalCount}` : ''}</Text>
                </View>
              ) : null}
              <PractiseButton knowledgePointId={step.target} label="Luyện điểm này" />
            </View>
          );
        })}
      </View>
      {passed.length || unassessed.length ? (
        <View className="mt-3 gap-2">
          {passed.length ? <Note kind="good" label="Đã đạt" items={passed} /> : null}
          {unassessed.length ? <Note kind="improve" label="Chưa đủ bằng chứng để đánh giá" items={unassessed} /> : null}
        </View>
      ) : null}
    </Card>
  );
}
