import { Volume2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { OwlMascot } from '@/src/components/ui/owl-mascot';
import { ProgressBar } from '@/src/components/ui/progress-bar';
import { Text } from '@/src/components/ui/text';
import {
  answerFeedbackText,
  classifyAnswer,
  HINTED_CORRECT_NOTE,
  ratingForAnswer,
  shouldSubmitReview,
  type AnswerKind,
} from '../quiz/answer';
import { AnswerFeedback } from '../quiz/components/answer-feedback';
import { ChoiceList } from '../quiz/components/choice-list';
import { QuestionPrompt } from '../quiz/components/question-prompt';
import { TypedAnswer } from '../quiz/components/typed-answer';
import {
  buildChoices,
  buildFillBlank,
  canAskChoice,
  reviewKindFor,
  type QuizCard,
  type ReviewLevel,
} from '../quiz/questions';
import { recordOutcome, summarizeReview, type ReviewOutcome } from '../quiz/summary';
import { useLeaveTestGuard } from '@/src/features/practice/components/test-shell';
import { ReviewSummary } from './review-summary';
import { createRequestId } from '@/src/lib/request-id';

import {
  SoundToggle,
  useStudyMusic,
} from '@/src/features/session/components/sound-toggle';
import { haptics } from '@/src/lib/haptics';
import { sound } from '@/src/lib/sound';
import { colors } from '@/src/theme';
import { speakVocabularyPronunciation } from '@/src/features/vocab/pronunciation';
import { FlipCard } from './flip-card';
import type { SrsRating, StudyCard } from '../types';

/**
 * A due card plus what the quiz question types need: `meaning` is the bare back text
 * (the flip card's back also carries the IPA and the example) and the level decides the question type.
 */
export type ReviewCard = StudyCard & ReviewLevel & {
  meaning: string;
  /** Example sentence, used by the fill-in-the-blank question. */
  example?: string | null;
};

type StudySessionProps = {
  cards: ReviewCard[];
  onReview: (
    cardId: string,
    correct: boolean,
    requestId: string,
  ) => Promise<void>;
  hasMoreCards: boolean;
  onLoadMore: () => Promise<ReviewCard[]>;
  /** "Về sổ từ" */
  onExit: () => void;
  /** "Tra từ điển" */
  onOpenDictionary?: () => void;
};

type QuizFeedback = { correct: boolean; given: string; kind: AnswerKind; hinted: boolean };

export function StudySession({
  cards,
  onReview,
  hasMoreCards,
  onLoadMore,
  onExit,
  onOpenDictionary,
}: StudySessionProps) {
  const [queue, setQueue] = useState(cards);
  const [pool, setPool] = useState(cards);
  const [batchTotal, setBatchTotal] = useState(new Set(cards.map((card) => card.id)).size);
  const [feedback, setFeedback] = useState<QuizFeedback | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [outcomes, setOutcomes] = useState<ReviewOutcome<ReviewCard>[]>([]);
  const [pendingRating, setPendingRating] = useState<SrsRating | null>(null);
  const submitting = useRef(false);
  const requestIds = useRef(new Map<string, string>());
  const retried = useRef(new Set<string>());
  // Cards whose first attempt reached the server; later rounds of the same card are local practice.
  const submitted = useRef(new Set<string>());
  const current = queue[0];
  const finished = !current && reviewed > 0;
  const fill = useMemo(
    () => (current?.example ? buildFillBlank(current.example, current.front) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, current?.example, current?.front],
  );
  const kind = useMemo(
    () =>
      current
        ? reviewKindFor(current, canAskChoice(toQuiz(current), pool.map(toQuiz), 'back'), fill !== null)
        : 'flip',
    // The level of a card does not change inside a session; only the card does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, pool, fill],
  );
  const choices = useMemo(
    () => (current && kind === 'choice' ? buildChoices(toQuiz(current), pool.map(toQuiz), 'back') : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, kind, pool],
  );
  const remaining = new Set(queue.map((card) => card.id)).size;

  useStudyMusic(Boolean(current));
  // Hear each new card's word once as it appears; the speaker button replays it.
  useEffect(() => {
    // A typed question asks for the word itself, so it is not read out beforehand.
    if (current?.front && kind !== 'typed' && kind !== 'fill')
      void speakVocabularyPronunciation(
        current.front,
        current.pronunciationAudioReference,
      );
    return () => sound.stopSpeaking();
  }, [current?.id, current?.front, current?.pronunciationAudioReference, kind]);
  useEffect(() => {
    if (!finished) return;
    haptics.success();
    void sound.play('complete');
  }, [finished]);

  // Leaving with unrated cards asks first (header back, Android back and "Kết thúc" all end in a back navigation).
  useLeaveTestGuard(Boolean(current), 'Các thẻ đã chấm vẫn được lưu.', 'Dừng ôn tập?');

  const retryMissed = () => {
    const missedCards = summarizeReview(outcomes).missed;
    if (!missedCards.length) return;
    retried.current.clear();
    setFlipped(false);
    setFeedback(null);
    setError('');
    setOutcomes([]);
    setReviewed(0);
    setQueue(missedCards);
    setBatchTotal(missedCards.length);
  };

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setError('');
    try {
      const nextCards = await onLoadMore();
      if (!nextCards.length) {
        setError('Không còn thẻ nào đến hạn trong bộ này.');
        return;
      }
      retried.current.clear();
      setFlipped(false);
      setFeedback(null);
      setOutcomes([]);
      setReviewed(0);
      setQueue(nextCards);
      setPool(nextCards);
      setBatchTotal(new Set(nextCards.map((card) => card.id)).size);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Không tải thêm được thẻ. Hãy thử lại.',
      );
    } finally {
      setLoadingMore(false);
    }
  };

  if (!current && outcomes.length > 0) {
    const summary = summarizeReview(outcomes);
    return (
      <ReviewSummary
        summary={{
          ...summary,
          missed: summary.missed.map((card) => ({ id: card.id, front: card.front, meaning: card.meaning })),
        }}
        error={error}
        hasMoreCards={hasMoreCards}
        loadingMore={loadingMore}
        onLoadMore={() => void loadMore()}
        onRetryMissed={retryMissed}
        onExit={onExit}
        onOpenDictionary={onOpenDictionary}
      />
    );
  }

  if (!current) {
    return (
      <View className="flex-1 justify-center px-5">
        <View className="mb-4 items-center"><OwlMascot mood={cards.length === 0 ? 'wave' : 'cheer'} size={140} /></View>
        <Text weight="black" className="text-3xl">
          {cards.length === 0 ? 'Chưa có thẻ đến hạn' : 'Hoàn thành lượt ôn'}
        </Text>
        <Text className="mt-2 text-base leading-6 text-muted">
          {cards.length === 0
            ? 'Bạn đã ôn hết thẻ đến hạn trong bộ này.'
            : `Bạn đã ôn ${reviewed} thẻ. Mỗi thẻ sẽ quay lại khi đến hạn ôn tiếp.`}
        </Text>
        <View className="mt-6 gap-3">
          {error ? (
            <Text
              accessibilityRole="alert"
              className="mb-3 text-sm text-danger"
            >
              {error}
            </Text>
          ) : null}
          {hasMoreCards ? (
            <Button
              label={loadingMore ? 'Đang tải…' : 'Tiếp tục với thẻ còn lại'}
              loading={loadingMore}
              disabled={loadingMore}
              onPress={() => void loadMore()}
            />
          ) : null}
          <Button
            variant={hasMoreCards ? 'secondary' : 'primary'}
            label="Về sổ từ"
            onPress={onExit}
          />
          {onOpenDictionary ? (
            <Button
              variant="secondary"
              label="Tra từ điển"
              onPress={onOpenDictionary}
            />
          ) : null}
        </View>
      </View>
    );
  }

  const grade = async (rating: SrsRating) => {
    if (
      submitting.current ||
      (pendingRating !== null && pendingRating !== rating)
    )
      return;
    submitting.current = true;
    setPendingRating(rating);
    let id = requestIds.current.get(current.id);
    if (!id) {
      id = createRequestId();
      requestIds.current.set(current.id, id);
    }
    setReviewing(true);
    setError('');
    try {
      if (shouldSubmitReview(submitted.current, current.id)) {
        await onReview(current.id, rating === 'good', id);
        submitted.current.add(current.id);
      }
      if (rating === 'good') void sound.play('match');
      requestIds.current.delete(current.id);
      setPendingRating(null);
      setReviewed((count) => count + 1);
      setOutcomes((items) => recordOutcome(items, current, rating === 'good'));
      setFlipped(false);
      setFeedback(null);
      const requeue = rating === 'again' && !retried.current.has(current.id);
      if (requeue) retried.current.add(current.id);
      setQueue((items) => {
        const rest = items.slice(1);
        if (requeue) rest.splice(Math.min(2, rest.length), 0, current);
        return rest;
      });
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Chưa lưu được lượt ôn. Hãy thử lại.',
      );
    } finally {
      submitting.current = false;
      setReviewing(false);
    }
  };

  const answerQuiz = (correct: boolean, given: string, answerKind: AnswerKind, hinted = false) => {
    if (feedback) return;
    if (correct) haptics.tap();
    else haptics.warning();
    setFeedback({ correct, given, kind: answerKind, hinted });
  };
  const done = batchTotal - remaining;
  const answerText = kind === 'choice' ? current.meaning : current.front;
  const showSpeaker = (kind !== 'typed' && kind !== 'fill') || feedback !== null;

  return (
    <ScrollView
      className="flex-1"
      contentContainerClassName="px-5 pt-4 pb-10"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <ProgressBar
        value={done}
        max={batchTotal}
        tone="success"
        accessibilityLabel="Tiến độ ôn tập"
        valueText={`Đã ôn ${done} trên ${batchTotal} thẻ`}
      />
      <View className="mt-3 flex-row items-center justify-between">
        <Text
          weight="bold"
          className="text-xs uppercase tracking-wide text-muted"
        >
          Đã ôn {done}/{batchTotal}
        </Text>
        <View className="flex-row items-center gap-2">
          {showSpeaker ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Nghe phát âm ${current.front}`}
            hitSlop={6}
            onPress={() => {
              haptics.tap();
              void speakVocabularyPronunciation(
                current.front,
                current.pronunciationAudioReference,
              );
            }}
            className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
            style={{ backgroundColor: colors.accentSoft }}
          >
            <Volume2 size={19} color={colors.accentDeep} />
          </Pressable>
          ) : null}
          <SoundToggle />
        </View>
      </View>
      <View className="mt-4">
        {kind === 'flip' ? (
          <FlipCard
            key={current.id}
            front={current.front}
            back={current.back}
            imageUrl={current.imageUrl}
            flipped={flipped}
            onFlip={() => setFlipped((value) => !value)}
          />
        ) : kind === 'choice' ? (
          <QuestionPrompt
            label="Chọn nghĩa đúng"
            text={current.front}
            imageUrl={current.imageUrl}
          />
        ) : kind === 'fill' && fill ? (
          <QuestionPrompt
            label={`Điền vào câu · nghĩa: ${current.meaning}`}
            text={fill.masked}
            imageUrl={current.imageUrl}
          />
        ) : (
          <QuestionPrompt
            label="Gõ từ tiếng Anh có nghĩa này"
            text={current.meaning}
            imageUrl={current.imageUrl}
          />
        )}
      </View>
      <View className="mt-6 gap-3">
        {error ? (
          <Text
            accessibilityRole="alert"
            className="rounded-xl bg-danger-soft p-3 text-sm text-danger"
          >
            {error}
          </Text>
        ) : null}
        {kind === 'choice' ? (
          <ChoiceList
            choices={choices}
            answer={current.meaning}
            picked={feedback?.given ?? null}
            onPick={(choice) =>
              answerQuiz(
                choice === current.meaning,
                choice,
                choice === current.meaning ? 'correct' : 'wrong',
              )
            }
          />
        ) : null}
        {(kind === 'typed' || (kind === 'fill' && fill)) && !feedback ? (
          <TypedAnswer
            key={current.id}
            hintAnswer={kind === 'fill' && fill ? fill.token : current.front}
            placeholder={kind === 'fill' ? 'Nhập từ còn thiếu…' : undefined}
            onSubmit={(typed, hinted) => {
              const accepted = kind === 'fill' && fill ? fill.accepted : [current.front];
              const results = accepted.map((answer) =>
                classifyAnswer(typed, answer, pool.map((card) => card.front)),
              );
              const result = results.includes('correct') ? 'correct' : results[0];
              answerQuiz(result === 'correct', typed, result, hinted ?? false);
            }}
            onGiveUp={() => answerQuiz(false, '', 'blank')}
          />
        ) : null}
        {kind !== 'flip' && feedback ? (
          <AnswerFeedback
            correct={feedback.correct}
            message={feedback.correct && feedback.hinted ? HINTED_CORRECT_NOTE : answerFeedbackText(feedback.kind)}
            answer={answerText}
            busy={reviewing}
            onOverride={
              (kind === 'typed' || kind === 'fill') &&
              pendingRating === null &&
              feedback.given.trim()
                ? () => setFeedback({ ...feedback, correct: true })
                : undefined
            }
            onContinue={() => void grade(ratingForAnswer(feedback.correct, feedback.hinted))}
            continueLabel={pendingRating ? 'Gửi lại' : 'Tiếp tục'}
          />
        ) : null}
        {kind === 'flip' && flipped ? (
          <>
            <Button
              label={
                reviewing
                  ? 'Đang lưu…'
                  : pendingRating === 'again'
                    ? 'Gửi lại: Chưa thuộc'
                    : 'Chưa thuộc'
              }
              loading={reviewing}
              disabled={reviewing || pendingRating === 'good'}
              variant="secondary"
              onPress={() => void grade('again')}
            />
            <Button
              label={
                reviewing
                  ? 'Đang lưu…'
                  : pendingRating === 'good'
                    ? 'Gửi lại: Đã thuộc'
                    : 'Đã thuộc'
              }
              loading={reviewing}
              disabled={reviewing || pendingRating === 'again'}
              onPress={() => void grade('good')}
            />
          </>
        ) : null}
        {kind === 'flip' && !flipped ? (
          <Button
            label="Lật thẻ"
            onPress={() => {
              haptics.tap();
              void sound.play('tap');
              setFlipped(true);
            }}
          />
        ) : null}
        <Button
          variant="ghost"
          label="Kết thúc"
          disabled={reviewing}
          onPress={onExit}
        />
      </View>
    </ScrollView>
  );
}

function toQuiz(card: ReviewCard): QuizCard {
  return { id: card.id, front: card.front, back: card.meaning };
}
