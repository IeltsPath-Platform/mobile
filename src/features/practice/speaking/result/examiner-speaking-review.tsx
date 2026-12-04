import { useQuery } from '@tanstack/react-query';
import { Ban, Hourglass, ListChecks, Play, Sparkles, TrendingUp, UserCheck } from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

import { formatClock } from '../../model/clock';
import { getModelAnswerUrl, getSpeakingHumanReview, type SpeakingReviewDetail, type SpeakingSubmissionRecording } from '../../api/speaking';
import { Card } from '../../writing/result/writing-blocks';
import { AudioButton, OwnRecordingsCard, recordingTitle, useOnePlayer, useOwnRecording } from './speaking-audio';
import { useRemoteAudio } from './use-remote-audio';

/** The four criteria an examiner grades a Speaking answer on (contract human-review-v1). */
const CRITERIA: Record<string, string> = {
  FC: 'Fluency & Coherence',
  LR: 'Lexical Resource',
  GRA: 'Grammatical Range & Accuracy',
  PR: 'Pronunciation',
};

/** What a timed note is about, one for each criterion. */
// Read at render: the theme colours change with dark mode.
const noteCategory = (category: string): { label: string; tint: string; soft: string } => ({
  FLUENCY: { label: 'Trôi chảy', tint: colors.accentDeep, soft: colors.accentSoft },
  VOCABULARY: { label: 'Từ vựng', tint: colors.success, soft: colors.successSoft },
  GRAMMAR: { label: 'Ngữ pháp', tint: colors.accentWarm, soft: colors.warmSoft },
  PRONUNCIATION: { label: 'Phát âm', tint: colors.danger, soft: colors.dangerSoft },
} as Record<string, { label: string; tint: string; soft: string }>)[category] ?? { label: category, tint: colors.muted, soft: colors.surface };

/**
 * A Speaking answer the learner sent to an examiner (with Premium): waiting, withdrawn, or the examiner's band, criteria and
 * feedback, then per question the learner's recording, the teacher's comment, notes pinned to a moment (tap to hear that
 * moment) and the teacher's recorded model answer. There is no AI result to show or to report.
 */
export function ExaminerSpeakingReview({ submissionId, recordings }: { submissionId: string; recordings: SpeakingSubmissionRecording[] }) {
  const review = useQuery({
    queryKey: ['practice', 'speaking-human-review', submissionId],
    queryFn: ({ signal }) => getSpeakingHumanReview(submissionId, signal),
    // The examiner may finish at any moment: read it again each time the screen opens, not after the app-wide minute.
    staleTime: 0,
  });

  if (review.isPending) return <ActivityIndicator accessibilityLabel="Đang tải bài chấm của giáo viên" className="py-8" color={colors.accent} />;
  if (review.isError) {
    return (
      <Card>
        <Text className="text-sm text-ink">{safeErrorMessage(review.error, 'Chưa tải được bài chấm của giáo viên. Vui lòng thử lại.')}</Text>
        <View className="mt-3"><Button label="Tải lại" variant="secondary" onPress={() => void review.refetch()} /></View>
      </Card>
    );
  }

  const data = review.data;
  if (data.status === 'CANCELLED') {
    return <Notice Icon={Ban} color={colors.muted} title="Đã hủy yêu cầu chấm" text="Yêu cầu giáo viên chấm bài này đã được hủy và lượt chấm đã được trả lại." />;
  }
  if (data.status !== 'DONE') {
    return (
      <View className="gap-3.5">
        <Notice Icon={Hourglass} color={colors.accentWarm} title="Đang chờ giáo viên chấm" text="Giáo viên sẽ nghe các bản ghi và chấm theo 4 tiêu chí IELTS. Kết quả sẽ hiện ở đây và trong Lịch sử làm bài, mục Giáo viên chấm." />
        <OwnRecordingsCard submissionId={submissionId} recordings={recordings} />
      </View>
    );
  }

  return (
    <View className="gap-3.5">
      <Card>
        <View className="flex-row items-center gap-3">
          <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: colors.successSoft }}>
            <Text className="text-[10px] text-muted">Band</Text>
            <Text weight="black" className="text-lg" style={{ color: colors.success }}>{data.band == null ? '–' : data.band.toFixed(1)}</Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5"><UserCheck size={16} color={colors.success} /><Text weight="extrabold" className="text-base text-ink">Giáo viên đã chấm</Text></View>
            <Text className="mt-0.5 text-xs text-muted">Điểm và nhận xét do giáo viên chấm, không phải AI.</Text>
          </View>
        </View>
        {data.feedback ? <Text className="mt-3 text-sm leading-6 text-ink">{data.feedback}</Text> : null}
      </Card>
      {data.criteria?.length ? (
        <Card title="Điểm từng tiêu chí">
          {data.criteria.map((item) => (
            <View key={item.criterion} className="mt-2.5">
              <View className="flex-row items-center justify-between gap-3">
                <Text weight="bold" className="flex-1 text-sm text-ink">{CRITERIA[item.criterion] ?? item.criterion}</Text>
                <Text weight="extrabold" className="text-sm text-ink">{item.band == null ? '–' : item.band.toFixed(1)}</Text>
              </View>
              {item.comment ? <Text className="mt-1 text-[13px] leading-5 text-muted">{item.comment}</Text> : null}
            </View>
          ))}
        </Card>
      ) : null}
      <Summary detail={data.speakingDetail} />
      <QuestionReviews submissionId={submissionId} recordings={recordings} detail={data.speakingDetail} />
    </View>
  );
}

/** The teacher's summary: strengths, what to fix first, how to reach the next band. */
function Summary({ detail }: { detail: SpeakingReviewDetail | null | undefined }) {
  const summary = detail?.summary ?? {};
  const fixFirst = (summary?.fixFirst ?? []).filter((item) => item.trim());
  if (!summary.strengths && fixFirst.length === 0 && !summary.nextBand) return null;
  return (
    <Card title="Tóm tắt của giáo viên">
      {summary.strengths ? <SummaryBlock Icon={Sparkles} tint={colors.success} soft={colors.successSoft} title="Điểm mạnh" text={summary.strengths} /> : null}
      {fixFirst.length ? (
        <View className="mt-2.5 rounded-2xl p-3" style={{ backgroundColor: colors.warmSoft }}>
          <View className="flex-row items-center gap-1.5"><ListChecks size={16} color={colors.accentWarm} /><Text weight="extrabold" className="text-sm text-ink">Sửa trước</Text></View>
          {fixFirst.map((item, index) => (
            <View key={index} className="mt-1.5 flex-row gap-2">
              <Text weight="black" className="w-5 text-sm" style={{ color: colors.accentWarm }}>{index + 1}.</Text>
              <Text className="flex-1 text-sm leading-5 text-ink">{item}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {summary.nextBand ? <SummaryBlock Icon={TrendingUp} tint={colors.accentDeep} soft={colors.accentSoft} title="Để lên band tiếp theo" text={summary.nextBand} /> : null}
    </Card>
  );
}

function SummaryBlock({ Icon, tint, soft, title, text }: { Icon: typeof Sparkles; tint: string; soft: string; title: string; text: string }) {
  return (
    <View className="mt-2.5 rounded-2xl p-3" style={{ backgroundColor: soft }}>
      <View className="flex-row items-center gap-1.5"><Icon size={16} color={tint} /><Text weight="extrabold" className="text-sm text-ink">{title}</Text></View>
      <Text className="mt-1 text-sm leading-5 text-ink">{text}</Text>
    </View>
  );
}

/** One card per recording, in the order the learner answered (the examiner's `recordingIndex`). */
function QuestionReviews({ submissionId, recordings, detail }: { submissionId: string; recordings: SpeakingSubmissionRecording[]; detail: SpeakingReviewDetail | null | undefined }) {
  const player = useOnePlayer();
  if (recordings.length === 0) return null;
  return (
    <Card title="Nhận xét từng câu">
      {recordings.map((recording, index) => (
        <QuestionReview
          key={recording.questionVersionId}
          submissionId={submissionId}
          recording={recording}
          index={index}
          question={detail?.questions?.find((item) => item.recordingIndex === index)}
          notes={(detail?.notes ?? []).filter((item) => item.recordingIndex === index).sort((a, b) => a.atMs - b.atMs)}
          player={player}
        />
      ))}
    </Card>
  );
}

type Question = NonNullable<SpeakingReviewDetail['questions']>[number];
type Note = NonNullable<SpeakingReviewDetail['notes']>[number];

function QuestionReview({ submissionId, recording, index, question, notes, player }: {
  submissionId: string; recording: SpeakingSubmissionRecording; index: number; question: Question | undefined; notes: Note[]; player: ReturnType<typeof useOnePlayer>;
}) {
  const own = useOwnRecording(submissionId, recording, player);
  const modelKey = `model:${index}`;
  const loadModel = useCallback(() => getModelAnswerUrl(submissionId, index), [submissionId, index]);
  const { toggle } = player;
  const onModelActive = useCallback((on: boolean) => toggle(modelKey, on), [toggle, modelKey]);
  const model = useRemoteAudio(loadModel, player.active === modelKey, onModelActive);
  const title = recordingTitle(recording);
  return (
    <View className="mt-3 rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
      <Text weight="extrabold" className="text-sm text-ink">{title}</Text>
      {recording.question ? <Text className="mt-0.5 text-[13px] leading-5 text-muted">{recording.question}</Text> : null}
      <View className="mt-2.5 flex-row flex-wrap gap-2">
        {recording.uploaded ? <AudioButton label="Bài của bạn" spoken={`bài nói của bạn, ${title}`} audio={own} /> : null}
        {question?.modelAnswerAudio ? <AudioButton label="Giọng mẫu" spoken={`giọng mẫu của giáo viên, ${title}`} audio={model} tint={colors.success} soft={colors.successSoft} /> : null}
      </View>
      {question?.comment ? <Text className="mt-2.5 text-sm leading-5 text-ink">{question.comment}</Text> : null}
      {notes.map((note, position) => {
        const category = noteCategory(note.category);
        return (
          <View key={position} className="mt-2.5 rounded-xl bg-surface p-2.5" style={{ borderLeftWidth: 4, borderLeftColor: category.tint }}>
            <View className="flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={() => void own.play(note.atMs)}
                disabled={!recording.uploaded}
                accessibilityRole="button"
                accessibilityLabel={`Nghe bài của bạn từ ${formatClock(Math.floor(note.atMs / 1000))}`}
                hitSlop={8}
                className="flex-row items-center gap-1 rounded-full px-2.5 py-1"
                style={{ backgroundColor: colors.accentSoft }}>
                <Play size={11} color={colors.accentDeep} />
                <Text weight="bold" className="text-xs" style={{ color: colors.accentDeep, fontVariant: ['tabular-nums'] }}>{formatClock(Math.floor(note.atMs / 1000))}</Text>
              </Pressable>
              <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: category.soft }}><Text weight="bold" className="text-xs" style={{ color: category.tint }}>{category.label}</Text></View>
            </View>
            <Text className="mt-1.5 text-sm leading-5 text-ink">{note.note}</Text>
            {note.suggestion ? <Text className="mt-1 text-sm leading-5" style={{ color: colors.success }}>Gợi ý: {note.suggestion}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

function Notice({ Icon, color, title, text }: { Icon: typeof Hourglass; color: string; title: string; text: string }) {
  return (
    <Card>
      <View className="flex-row items-center gap-2"><Icon size={18} color={color} /><Text weight="extrabold" className="flex-1 text-base text-ink">{title}</Text></View>
      <Text className="mt-2 text-sm leading-5 text-muted">{text}</Text>
    </Card>
  );
}
