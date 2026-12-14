import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, Gauge, Hourglass, MessageSquareText, MessagesSquare, Play, UserCheck } from 'lucide-react-native';
import { useCallback } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

import { getExaminer } from '../../api/examiners';
import { findJobOfReview } from '../../api/grading-jobs';
import { LateExaminerNotice } from '../../grading/late-examiner-notice';
import { formatClock } from '../../model/clock';
import { getModelAnswerUrl, getSpeakingHumanReview, type SpeakingReviewDetail, type SpeakingSubmissionRecording } from '../../api/speaking';
import { CriterionMeter, Note as LabelledNote, StepNumber, Summary as Comment } from '../../components/result-blocks';
import { Card } from '../../writing/result/writing-blocks';
import { AudioButton, OwnRecordingsCard, recordingTitle, useOnePlayer, useOwnRecording } from './speaking-audio';
import { useRemoteAudio } from './use-remote-audio';

/**
 * The choices a learner has once the examiner is 48 hours late (keep waiting, change examiner, or cancel), the same as for an essay.
 * Nothing shows while the examiner still has time.
 */
function LateJob({ reviewId, onChanged }: { reviewId: string; onChanged: () => void }) {
  const client = useQueryClient();
  const job = useQuery({ queryKey: ['practice', 'job-of-review', reviewId], queryFn: ({ signal }) => findJobOfReview(reviewId, signal).catch(() => null), staleTime: 0 });
  const examinerId = job.data?.examinerId ?? null;
  const profile = useQuery({ queryKey: ['practice', 'examiner', examinerId], queryFn: ({ signal }) => getExaminer(examinerId!, signal).catch(() => null), enabled: Boolean(examinerId) });
  if (!job.data) return null;
  const refresh = () => {
    void job.refetch();
    void client.invalidateQueries({ queryKey: ['practice', 'grading-jobs'] });
    onChanged();
  };
  return <LateExaminerNotice job={job.data} examinerName={profile.data?.displayName} onChanged={refresh} />;
}

/** The four criteria an examiner grades a Speaking answer on (contract human-review-v1). */
const CRITERIA: Record<string, string> = {
  FC: 'Fluency & Coherence',
  LR: 'Lexical Resource',
  GRA: 'Grammatical Range & Accuracy',
  PR: 'Pronunciation',
};

/** What a timed note is about, one for each criterion. */
export const NOTE_CATEGORY: Record<string, string> = { FLUENCY: 'Trôi chảy', VOCABULARY: 'Từ vựng', GRAMMAR: 'Ngữ pháp', PRONUNCIATION: 'Phát âm' };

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
    return <Notice Icon={Ban} color={colors.muted} title="Đã hủy yêu cầu chấm" text="Giáo viên sẽ không chấm bài này nữa. Phí chấm bài đã được hoàn lại; bạn có thể ghi âm bài mới và gửi lại." />;
  }
  if (data.status !== 'DONE') {
    return (
      <View className="gap-3.5">
        <LateJob reviewId={data.reviewSubmissionId} onChanged={() => void review.refetch()} />
        <Notice Icon={Hourglass} color={colors.accentWarm} title="Đang chờ giáo viên chấm" text="Giáo viên sẽ nghe các bản ghi và chấm theo 4 tiêu chí IELTS. Kết quả sẽ hiện ở đây và trong Lịch sử làm bài, mục Giáo viên chấm." />
        <OwnRecordingsCard submissionId={submissionId} recordings={recordings} />
      </View>
    );
  }

  return (
    <View className="gap-3.5">
      <Card>
        <View className="flex-row items-center gap-3">
          <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: colors.surfaceTint }}>
            <Text className="text-[10px] text-muted">Band</Text>
            <Text weight="black" className="text-lg text-ink" style={{ fontVariant: ['tabular-nums'] }}>{data.band == null ? '–' : data.band.toFixed(1)}</Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1.5"><UserCheck size={16} color={colors.ink} /><Text weight="extrabold" className="text-base text-ink">Giáo viên đã chấm</Text></View>
            <Text className="mt-0.5 text-xs text-muted">Điểm và nhận xét do giáo viên chấm, không phải AI.</Text>
          </View>
        </View>
        {data.feedback ? <View className="mt-3"><Comment text={data.feedback} folded={false} /></View> : null}
      </Card>
      {data.criteria?.length ? <TeacherCriteria criteria={data.criteria} /> : null}
      <Summary detail={data.speakingDetail} />
      <QuestionReviews submissionId={submissionId} recordings={recordings} detail={data.speakingDetail} />
    </View>
  );
}

/** The teacher's band for each criterion with their comment under it; the lowest band is marked when the bands differ. */
function TeacherCriteria({ criteria }: { criteria: { criterion: string; band?: number | null; comment?: string | null }[] }) {
  const bands = criteria.flatMap((item) => (item.band == null ? [] : [item.band]));
  const lowest = bands.length > 1 && Math.min(...bands) < Math.max(...bands) ? Math.min(...bands) : null;
  return (
    <Card title="Điểm từng tiêu chí" Icon={Gauge} right={<Text className="text-xs text-muted">Thang 0–9</Text>}>
      {criteria.map((item) => (
        <View key={item.criterion}>
          <CriterionMeter name={CRITERIA[item.criterion] ?? item.criterion} band={item.band ?? null} weakest={item.band != null && item.band === lowest} />
          {item.comment?.trim() ? <Text className="-mt-0.5 mb-1 text-[15px] leading-6 text-ink">{item.comment.trim()}</Text> : null}
        </View>
      ))}
    </Card>
  );
}

/** The teacher's summary: strengths, what to fix first, how to reach the next band, each under the teacher's own heading. */
function Summary({ detail }: { detail: SpeakingReviewDetail | null | undefined }) {
  const summary = detail?.summary ?? {};
  const fixFirst = (summary?.fixFirst ?? []).filter((item) => item.trim());
  if (!summary.strengths && fixFirst.length === 0 && !summary.nextBand) return null;
  return (
    <Card title="Tóm tắt của giáo viên" Icon={MessageSquareText}>
      <View className="gap-3">
        <LabelledNote kind="good" label="Điểm mạnh" text={summary.strengths} />
        {fixFirst.length ? (
          <View className="gap-2">
            <Text weight="extrabold" className="text-[13px] text-muted">Sửa trước</Text>
            {fixFirst.map((item, index) => (
              <View key={index} className="flex-row items-start gap-2.5 rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
                <StepNumber value={index + 1} />
                <Text className="flex-1 pt-0.5 text-[15px] leading-6 text-ink">{item.trim()}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <LabelledNote kind="next" label="Để lên band tiếp theo" text={summary.nextBand} />
      </View>
    </Card>
  );
}

/** One card per recording, in the order the learner answered (the examiner's `recordingIndex`). */
function QuestionReviews({ submissionId, recordings, detail }: { submissionId: string; recordings: SpeakingSubmissionRecording[]; detail: SpeakingReviewDetail | null | undefined }) {
  const player = useOnePlayer();
  if (recordings.length === 0) return null;
  return (
    <Card title="Nhận xét từng câu" Icon={MessagesSquare}>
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
        {question?.modelAnswerAudio ? <AudioButton label="Giọng mẫu" spoken={`giọng mẫu của giáo viên, ${title}`} audio={model} /> : null}
      </View>
      {question?.comment?.trim() ? <Text className="mt-2.5 text-[15px] leading-6 text-ink">{question.comment.trim()}</Text> : null}
      {notes.map((note, position) => (
        <View key={position} className="mt-2.5 rounded-xl bg-surface p-3">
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
            <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: colors.surfaceTint }}><Text weight="bold" className="text-xs text-ink">{NOTE_CATEGORY[note.category] ?? note.category}</Text></View>
          </View>
          <Text className="mt-1.5 text-[15px] leading-6 text-ink">{note.note}</Text>
          {note.suggestion ? <View className="mt-2"><LabelledNote kind="fix" label="Gợi ý" text={note.suggestion} /></View> : null}
        </View>
      ))}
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
