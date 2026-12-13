import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { OwlMascot } from '@/src/components/ui/owl-mascot';
import { ProgressBar } from '@/src/components/ui/progress-bar';
import { Text } from '@/src/components/ui/text';
import { useDeckQuizCards } from '@/src/features/flashcards/quiz/api';
import { answerFeedbackText, classifyAnswer, type AnswerKind } from '@/src/features/flashcards/quiz/answer';
import { AnswerFeedback } from '@/src/features/flashcards/quiz/components/answer-feedback';
import { ChoiceList } from '@/src/features/flashcards/quiz/components/choice-list';
import { QuizShell } from '@/src/features/flashcards/quiz/components/quiz-states';
import { QuestionPrompt } from '@/src/features/flashcards/quiz/components/question-prompt';
import { TypedAnswer } from '@/src/features/flashcards/quiz/components/typed-answer';
import {
  applyLearnResult,
  buildChoices,
  learnCounts,
  startLearn,
  type QuizCard,
} from '@/src/features/flashcards/quiz/questions';
import { useHardwareBack } from '@/src/features/games/use-hardware-back';
import { haptics } from '@/src/lib/haptics';
import { sound } from '@/src/lib/sound';

type Feedback = { correct: boolean; given: string; kind: AnswerKind };

function leaveToDeck(deckId: string) {
  // Pops back to the deck when it is in the stack; otherwise (opened from "Lưu và học") goes to the deck itself.
  router.dismissTo({ pathname: '/flashcards/deck/[deckId]', params: { deckId } });
}

export default function DeckLearnScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const { access, deck, cards } = useDeckQuizCards(deckId);
  const title = deck.data?.name ?? 'Học thẻ';
  const back = useCallback(() => leaveToDeck(deckId), [deckId]);
  useHardwareBack(back, Boolean(deckId));
  return (
    <QuizShell
      title={title}
      fallbackHref="/(tabs)/flashcards"
      enabled={access}
      loading={Boolean(deckId) && (deck.isPending || cards.isPending)}
      error={!deckId ? 'Không tìm thấy bộ thẻ.' : (deck.error ?? cards.error)?.message}
      onRetry={() => {
        void deck.refetch();
        void cards.refetch();
      }}
      minCards={2}
      cardCount={cards.data?.length}>
      <BackHeader title={title} subtitle="Chế độ học" fallbackHref="/(tabs)/flashcards" onBack={back} />
      {cards.data ? <LearnSession key={deckId} deckId={deckId} cards={cards.data} /> : null}
    </QuizShell>
  );
}

function LearnSession({ deckId, cards }: { deckId: string; cards: QuizCard[] }) {
  const [rawState, setState] = useState(() => startLearn(cards));
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  // A queued card that is no longer in the deck is skipped instead of ending the session.
  const state = useMemo(() => ({ ...rawState, queue: rawState.queue.filter((id) => byId.has(id)) }), [rawState, byId]);

  const currentId = state.queue[0];
  const current = currentId ? byId.get(currentId) : undefined;
  const stage = current ? state.stages[current.id] : 2;
  const choices = useMemo(
    () => (current && stage === 0 ? buildChoices(current, cards, 'back') : []),
    // Reshuffle only when the question changes, not on every feedback render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id, stage, cards],
  );
  const counts = learnCounts(state);
  const finished = !currentId;

  useEffect(() => {
    if (!finished) return;
    haptics.success();
    void sound.play('complete');
  }, [finished]);

  const answer = (correct: boolean, given: string, kind: AnswerKind) => {
    if (!current || feedback) return;
    if (correct) {
      haptics.tap();
      void sound.play('match');
    } else haptics.warning();
    setFeedback({ correct, given, kind });
  };
  const next = (override = false) => {
    if (!feedback) return;
    setState(applyLearnResult(state, feedback.correct || override));
    setFeedback(null);
  };
  const restart = () => {
    setState(startLearn(cards));
    setFeedback(null);
  };

  const answerText = current ? (stage === 0 ? current.back : current.front) : '';
  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'web' ? undefined : 'padding'}>
    <ScrollView
      className="flex-1"
      contentContainerClassName="gap-5 px-5 pb-10 pt-4"
      keyboardShouldPersistTaps="handled">
      <View className="gap-2">
        <ProgressBar
          value={counts.mastered}
          max={cards.length}
          tone="success"
          accessibilityLabel="Tiến độ học"
          valueText={`${counts.mastered} trên ${cards.length} thẻ đã thuộc`}
        />
        <View className="flex-row justify-between">
          <Text className="text-xs text-muted">Chưa học {counts.fresh}</Text>
          <Text className="text-xs text-muted">Đang học {counts.learning}</Text>
          <Text weight="bold" className="text-xs text-ink">
            Đã thuộc {counts.mastered}
          </Text>
        </View>
      </View>

      {!current ? (
        <View className="items-center gap-3 pt-4">
          <OwlMascot mood="cheer" size={140} />
          <Text weight="black" className="text-center text-3xl text-ink">
            Bạn đã học xong {cards.length} thẻ!
          </Text>
          <Text className="text-center text-base leading-6 text-muted">Bạn đã trả lời {state.answered} câu để thuộc cả bộ.</Text>
          <View className="mt-4 w-full gap-3">
            <Button label="Học lại" onPress={restart} />
            <Button variant="secondary" label="Về bộ thẻ" onPress={() => leaveToDeck(deckId)} />
          </View>
        </View>
      ) : (
        <>
          <QuestionPrompt
            label={stage === 0 ? 'Thuật ngữ — chọn định nghĩa đúng' : 'Định nghĩa — gõ thuật ngữ tương ứng'}
            text={stage === 0 ? current.front : current.back}
            imageUrl={current.imageUrl}
          />
          {stage === 0 ? (
            <ChoiceList
              choices={choices}
              answer={current.back}
              picked={feedback?.given ?? null}
              onPick={(choice) => answer(choice === current.back, choice, choice === current.back ? 'correct' : 'wrong')}
            />
          ) : feedback ? null : (
            <TypedAnswer
              key={`${current.id}-${state.answered}`}
              onSubmit={(typed) => {
                const kind = classifyAnswer(typed, current.front, cards.map((card) => card.front));
                answer(kind === 'correct', typed, kind);
              }}
              onGiveUp={() => answer(false, '', 'blank')}
            />
          )}
          {feedback ? (
            <AnswerFeedback
              correct={feedback.correct}
              message={answerFeedbackText(feedback.kind)}
              answer={answerText}
              onOverride={stage === 1 && feedback.given.trim() && !feedback.correct ? () => next(true) : undefined}
              onContinue={() => next()}
            />
          ) : null}
        </>
      )}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
