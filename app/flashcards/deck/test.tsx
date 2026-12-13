import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { Card } from '@/src/components/ui/card';
import { OwlMascot } from '@/src/components/ui/owl-mascot';
import { ProgressBar } from '@/src/components/ui/progress-bar';
import { Text } from '@/src/components/ui/text';
import { TextField } from '@/src/components/ui/text-field';
import { useDeckQuizCards } from '@/src/features/flashcards/quiz/api';
import { Chip } from '@/src/features/flashcards/quiz/components/chip';
import { ChoiceList } from '@/src/features/flashcards/quiz/components/choice-list';
import { QuestionPrompt } from '@/src/features/flashcards/quiz/components/question-prompt';
import { QuizShell } from '@/src/features/flashcards/quiz/components/quiz-states';
import {
  TEST_TYPE_LABELS,
  describeCorrectAnswer,
  describeResponse,
  generateTest,
  scoreTest,
  type AnswerSide,
  type QuizCard,
  type TestQuestion,
  type TestQuestionType,
  type TestResponse,
} from '@/src/features/flashcards/quiz/questions';
import { useHardwareBack } from '@/src/features/games/use-hardware-back';
import { haptics } from '@/src/lib/haptics';
import { sound } from '@/src/lib/sound';

const ALL_TYPES: TestQuestionType[] = ['choice', 'truefalse', 'written'];
const COUNT_PRESETS = [5, 10, 20];

function leaveToDeck(deckId: string) {
  // Pops back to the deck when it is in the stack; otherwise goes to the deck itself.
  router.dismissTo({ pathname: '/flashcards/deck/[deckId]', params: { deckId } });
}

export default function DeckTestScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const { access, deck, cards } = useDeckQuizCards(deckId);
  const title = deck.data?.name ?? 'Kiểm tra';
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
      <BackHeader title={title} subtitle="Bài kiểm tra" fallbackHref="/(tabs)/flashcards" onBack={back} />
      {cards.data ? <TestSession key={deckId} deckId={deckId} cards={cards.data} /> : null}
    </QuizShell>
  );
}

function TestSession({ deckId, cards }: { deckId: string; cards: QuizCard[] }) {
  const [count, setCount] = useState(Math.min(10, cards.length));
  const [types, setTypes] = useState<TestQuestionType[]>(ALL_TYPES);
  const [answerWith, setAnswerWith] = useState<AnswerSide>('back');
  const [questions, setQuestions] = useState<TestQuestion[] | null>(null);
  const [responses, setResponses] = useState<Record<number, TestResponse>>({});
  const [index, setIndex] = useState(0);
  const [graded, setGraded] = useState(false);

  const start = () => {
    setQuestions(generateTest(cards, { count, types, answerWith }));
    setResponses({});
    setIndex(0);
    setGraded(false);
  };
  const result = useMemo(() => (graded && questions ? scoreTest(questions, responses) : null), [graded, questions, responses]);

  useEffect(() => {
    if (!result) return;
    haptics.success();
    if (result.percent >= 70) void sound.play('complete');
  }, [result]);

  const presets = [...COUNT_PRESETS.filter((value) => value < cards.length), cards.length];
  const toggleType = (type: TestQuestionType) =>
    setTypes((value) => (value.includes(type) ? value.filter((item) => item !== type) : [...value, type]));

  if (!questions) {
    return (
      <ScrollView className="flex-1" contentContainerClassName="gap-6 px-5 pb-10 pt-5">
        <Text weight="black" className="text-2xl text-ink">
          Thiết lập bài kiểm tra
        </Text>
        <View className="gap-3">
          <Text weight="bold" className="text-sm text-ink">
            Số câu hỏi (tối đa {cards.length})
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {presets.map((value) => (
              <Chip key={value} label={value === cards.length ? `Tất cả (${value})` : String(value)} selected={count === value} onPress={() => setCount(value)} />
            ))}
          </View>
        </View>
        <View className="gap-3">
          <Text weight="bold" className="text-sm text-ink">
            Trả lời bằng
          </Text>
          <View className="flex-row flex-wrap gap-2">
            <Chip label="Định nghĩa" selected={answerWith === 'back'} onPress={() => setAnswerWith('back')} />
            <Chip label="Thuật ngữ" selected={answerWith === 'front'} onPress={() => setAnswerWith('front')} />
          </View>
        </View>
        <View className="gap-3">
          <Text weight="bold" className="text-sm text-ink">
            Loại câu hỏi
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {ALL_TYPES.map((type) => (
              <Chip key={type} label={TEST_TYPE_LABELS[type]} selected={types.includes(type)} onPress={() => toggleType(type)} />
            ))}
          </View>
          {!types.length ? <Text className="text-sm text-danger">Chọn ít nhất một loại câu hỏi.</Text> : null}
        </View>
        <Button label="Bắt đầu làm bài" disabled={!types.length} onPress={start} />
      </ScrollView>
    );
  }

  if (result) {
    return (
      <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-10 pt-5">
        <View className="items-center gap-2">
          <OwlMascot mood={result.percent >= 70 ? 'cheer' : 'wave'} size={120} />
          <Text weight="black" className="text-5xl text-ink" accessibilityLabel={`Điểm ${result.percent} phần trăm`}>
            {result.percent}%
          </Text>
          <Text weight="bold" className="text-lg text-ink">
            {result.score === result.total ? 'Tuyệt vời, đúng hết!' : result.percent >= 70 ? 'Làm tốt lắm!' : 'Cần ôn thêm một chút'}
          </Text>
          <Text className="text-base text-muted">
            {result.score} đúng · {result.total - result.score} sai trên {result.total} câu
          </Text>
        </View>
        {result.wrong.length ? (
          <View className="gap-3">
            <Text weight="bold" className="text-base text-ink">
              Câu trả lời sai ({result.wrong.length})
            </Text>
            {result.wrong.map(({ index: at, question, response }) => (
              <Card key={at} className="gap-1.5">
                <Text className="text-xs text-muted">
                  Câu {at + 1} · {TEST_TYPE_LABELS[question.type]}
                </Text>
                <Text weight="bold" className="text-base text-ink">
                  {question.prompt}
                </Text>
                {question.type === 'truefalse' ? <Text className="text-sm text-muted">Cặp đã cho: {question.shownPair}</Text> : null}
                <Text className="text-sm text-danger">Bạn chọn: {describeResponse(question, response)}</Text>
                <Text className="text-sm text-success">Đáp án đúng: {describeCorrectAnswer(question)}</Text>
              </Card>
            ))}
          </View>
        ) : null}
        <View className="gap-3">
          <Button label="Làm lại" onPress={start} />
          <Button variant="secondary" label="Đổi thiết lập" onPress={() => setQuestions(null)} />
          <Button variant="ghost" label="Về bộ thẻ" onPress={() => leaveToDeck(deckId)} />
        </View>
      </ScrollView>
    );
  }

  const question = questions[index];
  const answered = Object.values(responses).filter((value) => value !== "").length;
  const isLast = index === questions.length - 1;
  const respond = (value: TestResponse) => setResponses((current) => ({ ...current, [index]: value }));
  const response = responses[index];
  const submitEarly = () => {
    const left = questions.length - answered;
    if (left === 0) { setGraded(true); return; }
    Alert.alert(`Nộp bài khi còn ${left} câu chưa trả lời?`, undefined, [
      { text: 'Làm tiếp', style: 'cancel' },
      { text: 'Nộp bài', style: 'destructive', onPress: () => setGraded(true) },
    ]);
  };
  return (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'web' ? undefined : 'padding'}>
    <ScrollView className="flex-1" contentContainerClassName="gap-5 px-5 pb-10 pt-4" keyboardShouldPersistTaps="handled">
      <View className="gap-2">
        <ProgressBar value={answered} max={questions.length} accessibilityLabel="Số câu đã trả lời" valueText={`${answered} trên ${questions.length} câu`} />
        <Text className="text-xs text-muted">
          Câu {index + 1}/{questions.length} · Đã trả lời {answered}
        </Text>
      </View>
      <QuestionPrompt label={TEST_TYPE_LABELS[question.type]} text={question.prompt} imageUrl={question.card.imageUrl} />
      {question.type === 'choice' ? (
        <ChoiceList
          key={index}
          choices={question.choices ?? []}
          answer={question.answer}
          picked={typeof response === 'string' ? response : null}
          reveal={false}
          onPick={respond}
        />
      ) : null}
      {question.type === 'truefalse' ? (
        <View className="gap-3">
          <Card>
            <Text className="text-xs text-muted">Cặp này có đúng không?</Text>
            <Text weight="bold" className="mt-1 text-lg text-ink">
              {question.shownPair}
            </Text>
          </Card>
          <View className="flex-row flex-wrap gap-2">
            <Chip label="Đúng" selected={response === true} onPress={() => respond(true)} />
            <Chip label="Sai" selected={response === false} onPress={() => respond(false)} />
          </View>
        </View>
      ) : null}
      {question.type === 'written' ? (
        <TextField
          key={index}
          label="Câu trả lời"
          value={typeof response === 'string' ? response : ''}
          onChangeText={respond}
          placeholder="Nhập câu trả lời…"
          autoCapitalize="none"
          autoCorrect={false}
        />
      ) : null}
      <View className="gap-3">
        {isLast ? (
          <Button
            label={answered < questions.length ? `Nộp bài (còn ${questions.length - answered} câu chưa trả lời)` : 'Nộp bài'}
            onPress={() => setGraded(true)}
          />
        ) : (
          <Button label="Câu tiếp theo" onPress={() => setIndex(index + 1)} />
        )}
        {index > 0 ? <Button variant="secondary" label="Câu trước" onPress={() => setIndex(index - 1)} /> : null}
        {!isLast ? <Button variant="ghost" label="Nộp bài ngay" onPress={submitEarly} /> : null}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}
