import { useQuery } from '@tanstack/react-query';
import { BookOpen, Highlighter, MessagesSquare, Play, SpellCheck, UserCheck } from 'lucide-react-native';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { errorTypesByCode, getApprovedErrorTypes, type LearnerErrorType } from '@/src/features/practice/api/examiner-reviews';
import { Note, StepNumber } from '@/src/features/practice/components/result-blocks';
import { formatClock } from '@/src/features/practice/model/clock';
import { markByOffsets, shownMarks } from '@/src/features/practice/model/review-marks';
import { NOTE_CATEGORY } from '@/src/features/practice/speaking/result/examiner-speaking-review';
import { AudioButton, useOnePlayer } from '@/src/features/practice/speaking/result/speaking-audio';
import { useRemoteAudio } from '@/src/features/practice/speaking/result/use-remote-audio';
import { MarkDetail } from '@/src/features/practice/writing/result/examiner-result';
import { colors, lightColors } from '@/src/theme';

import { placementApi } from './api';
import { answerCount, type ExaminerEssayMarks, type ExaminerSpeakingMarks } from './examiner-marks';

/** The approved error catalogue, the only codes a learner is shown a name and a fix for (shared with the practice results). */
function useErrorTypes() {
  const catalogue = useQuery({ queryKey: ['practice', 'error-types'], queryFn: ({ signal }) => getApprovedErrorTypes(signal).catch(() => []), staleTime: 600_000 });
  return useMemo(() => errorTypesByCode(catalogue.data), [catalogue.data]);
}

/** "Giáo viên chấm": tells an examiner's grade apart from the AI's. */
export function TeacherBadge() {
  return (
    <View className="flex-row items-center gap-1.5 self-start rounded-full px-3 py-1" style={{ backgroundColor: colors.accentSoft }}>
      <UserCheck size={14} color={colors.accentDeep} />
      <Text weight="bold" className="text-xs" style={{ color: colors.accentDeep }}>Giáo viên chấm</Text>
    </View>
  );
}

function Block({ Icon, title, children }: { Icon: typeof BookOpen; title: string; children: ReactNode }) {
  return (
    <View className="mt-5">
      <View className="mb-2 flex-row items-center gap-1.5"><Icon size={16} color={colors.ink} /><Text weight="extrabold" className="text-base text-ink">{title}</Text></View>
      {children}
    </View>
  );
}

/**
 * The essay as the examiner marked it: the marked places tinted and numbered (a tap picks that mark in the list below),
 * each mark with what was written, the examiner's fix and the catalogue's fix for its error type, then the error types.
 */
export function ExaminerEssayReview({ marks }: { marks: ExaminerEssayMarks }) {
  const types = useErrorTypes();
  const [active, setActive] = useState<number | null>(null);
  const segments = useMemo(() => markByOffsets(marks.essayText, marks.annotations), [marks.essayText, marks.annotations]);
  const shown = shownMarks(segments);
  const codes = [...new Set([...marks.errorCodes, ...marks.annotations.flatMap((item) => (item.errorCode ? [item.errorCode] : []))])];
  const explained = codes.map((code) => types.get(code)).filter((type): type is LearnerErrorType => type !== undefined);
  const nameOf = (code: string | null | undefined) => (code ? types.get(code)?.name ?? null : null);
  const words = marks.essayText.trim().split(/\s+/).length;

  return (
    <>
      <Block Icon={Highlighter} title={`Bài viết của bạn · ${words} từ`}>
        {shown.length ? <Text className="mb-2 text-xs text-muted">Chạm vào chỗ được tô màu để xem lỗi và cách sửa bên dưới.</Text> : null}
        <View className="rounded-2xl p-3.5" style={{ backgroundColor: colors.canvas }}>
          <Text className="text-[15px] leading-7 text-ink">
            {segments.map((segment, index) => segment.annotation ? (
              <Text
                key={index}
                suppressHighlighting
                onPress={() => setActive(segment.number ?? null)}
                style={segment.number === active ? { backgroundColor: colors.xp, color: lightColors.ink, textDecorationLine: 'underline' } : { backgroundColor: colors.warmSoft, textDecorationLine: 'underline' }}>
                {segment.text}<Text weight="bold" className="text-[10px]" style={{ color: colors.accentWarm }}> {segment.number}</Text>
              </Text>
            ) : <Text key={index}>{segment.text}</Text>)}
          </Text>
        </View>
      </Block>

      {shown.length ? (
        <Block Icon={SpellCheck} title={`Các lỗi cần sửa (${shown.length})`}>
          <View className="gap-3">
            {shown.map(({ annotation, number }) => (
              <Pressable
                key={number}
                onPress={() => setActive(number)}
                accessibilityRole="button"
                accessibilityLabel={`Lỗi số ${number}`}
                className="gap-2.5 rounded-2xl p-3"
                style={{ backgroundColor: number === active ? colors.warmSoft : colors.canvas }}>
                <MarkDetail number={number} annotation={annotation} name={nameOf(annotation.errorCode)} fixHint={annotation.errorCode ? types.get(annotation.errorCode)?.fixHint : null} />
              </Pressable>
            ))}
          </View>
        </Block>
      ) : <Text className="mt-4 text-sm text-muted">Giáo viên không đánh dấu lỗi cụ thể trong bài này.</Text>}

      {explained.length ? (
        <Block Icon={BookOpen} title="Các loại lỗi trong bài">
          <View className="gap-3">
            {explained.map((type) => (
              <View key={type.code}>
                <Text weight="extrabold" className="text-[15px] text-ink">{type.name}</Text>
                {type.fixHint ? <Text className="mt-0.5 text-[15px] leading-6 text-ink">{type.fixHint}</Text> : null}
              </View>
            ))}
          </View>
        </Block>
      ) : null}
    </>
  );
}

/**
 * The examiner's Speaking notes: their summary (strengths, what to fix first, how to reach the next band), then one card
 * per answer with the question, the learner's recording and the examiner's model answer, the examiner's comment, and notes
 * pinned to a moment (a tap plays the learner's answer from there). Only one recording sounds at a time.
 */
export function ExaminerSpeakingReview({ attemptId, marks }: { attemptId: string; marks: ExaminerSpeakingMarks }) {
  const player = useOnePlayer();
  const summary = marks.detail.summary ?? {};
  const fixFirst = (summary.fixFirst ?? []).filter((item) => item.trim());
  const count = answerCount(marks);
  return (
    <>
      {summary.strengths?.trim() || fixFirst.length || summary.nextBand?.trim() ? (
        <Block Icon={UserCheck} title="Tóm tắt của giáo viên">
          <View className="gap-3">
            <Note kind="good" label="Điểm mạnh" text={summary.strengths} />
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
            <Note kind="next" label="Để lên band tiếp theo" text={summary.nextBand} />
          </View>
        </Block>
      ) : null}

      {count > 0 ? (
        <Block Icon={MessagesSquare} title="Nhận xét từng câu">
          <View className="gap-3">
            {Array.from({ length: count }, (_, index) => (
              <AnswerReview key={index} attemptId={attemptId} index={index} marks={marks} player={player} />
            ))}
          </View>
        </Block>
      ) : null}
    </>
  );
}

function AnswerReview({ attemptId, index, marks, player }: { attemptId: string; index: number; marks: ExaminerSpeakingMarks; player: ReturnType<typeof useOnePlayer> }) {
  const question = marks.questions[index]?.trim() || null;
  const review = marks.detail.questions?.find((item) => item.recordingIndex === index);
  const notes = (marks.detail.notes ?? []).filter((item) => item.recordingIndex === index).sort((a, b) => a.atMs - b.atMs);
  const { toggle, active } = player;

  const ownKey = `own:${index}`;
  const loadOwn = useCallback(() => placementApi.recordingUrl(attemptId, index), [attemptId, index]);
  const onOwnActive = useCallback((on: boolean) => toggle(ownKey, on), [toggle, ownKey]);
  const own = useRemoteAudio(loadOwn, active === ownKey, onOwnActive);

  const modelKey = `model:${index}`;
  const loadModel = useCallback(() => placementApi.modelAnswerUrl(attemptId, index), [attemptId, index]);
  const onModelActive = useCallback((on: boolean) => toggle(modelKey, on), [toggle, modelKey]);
  const model = useRemoteAudio(loadModel, active === modelKey, onModelActive);

  const title = `Câu ${index + 1}`;
  return (
    <View className="rounded-2xl p-3" style={{ backgroundColor: colors.canvas }}>
      <Text weight="extrabold" className="text-sm text-ink">{title}</Text>
      {question ? <Text className="mt-0.5 text-[13px] leading-5 text-muted">{question}</Text> : null}
      <View className="mt-2.5 flex-row flex-wrap gap-2">
        <AudioButton label="Bài của bạn" spoken={`bài nói của bạn, ${title}`} audio={own} />
        {review?.modelAnswerAudio ? <AudioButton label="Giọng mẫu" spoken={`giọng mẫu của giáo viên, ${title}`} audio={model} /> : null}
      </View>
      {review?.comment?.trim() ? <Text className="mt-2.5 text-[15px] leading-6 text-ink">{review.comment.trim()}</Text> : null}
      {notes.map((note, position) => (
        <View key={position} className="mt-2.5 rounded-xl bg-surface p-3">
          <View className="flex-row flex-wrap items-center gap-2">
            <Pressable
              onPress={() => void own.play(note.atMs)}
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
          {note.suggestion ? <View className="mt-2"><Note kind="fix" label="Gợi ý" text={note.suggestion} /></View> : null}
        </View>
      ))}
    </View>
  );
}
