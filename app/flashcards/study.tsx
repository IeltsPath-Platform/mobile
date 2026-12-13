import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { ActivityIndicator, View } from 'react-native';
import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { FormAlert } from '@/src/components/ui/form-alert';
import { Text } from '@/src/components/ui/text';
import { StudySession } from '@/src/features/flashcards/components/study-session';

import {
  parseStudyScope,
  scopeSubtitle,
  toStudyCards,
  useDueStudy,
  useScopedStudy,
} from '@/src/features/flashcards/use-due-study';
import { FlashcardSignIn } from '@/src/features/flashcards/components/query-state';
import { colors } from '@/src/theme';

const TITLE = 'Ôn tất cả thẻ';
const noMoreCards = async () => [];

export default function AllCardsStudyScreen() {
  const params = useLocalSearchParams<{ level?: string; flashcardId?: string }>();
  const scope = useMemo(
    () => parseStudyScope(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params.level, params.flashcardId],
  );
  const { due, review, loadMore, enabled } = useDueStudy(undefined, { skip: scope !== null });
  const scoped = useScopedStudy(scope);
  const query = scope ? scoped : due;

  if (!enabled)
    return (
      <View className="flex-1 bg-canvas">
        <FlashcardSignIn />
      </View>
    );
  if (query.isPending)
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title={TITLE} fallbackHref="/(tabs)/flashcards" />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.accent} />
          <Text className="mt-3 text-sm text-muted">
            {scope ? 'Đang tải từ cần ôn…' : 'Đang tải thẻ đến hạn…'}
          </Text>
        </View>
      </View>
    );
  if (query.isError)
    return (
      <View className="flex-1 bg-canvas">
        <BackHeader title={TITLE} fallbackHref="/(tabs)/flashcards" />
        <View className="p-5">
          <FormAlert tone="error" message={query.error.message} />
          <Button
            className="mt-4"
            label="Thử lại"
            onPress={() => void query.refetch()}
          />
        </View>
      </View>
    );
  const exit = () => router.back();
  const openDictionary = () => router.navigate({ pathname: '/(tabs)/flashcards', params: { dictionary: String(Date.now()) } });
  const cards = scoped.data ?? [];
  const subtitle = scope
    ? scopeSubtitle(scope, cards.length, cards[0]?.front)
    : `${due.data?.total ?? 0} thẻ đang đến hạn`;
  return (
    <View className="flex-1 bg-canvas">
      <BackHeader
        title={TITLE}
        subtitle={subtitle ?? undefined}
        fallbackHref="/(tabs)/flashcards"
      />
      {scope ? (
        <StudySession
          key={`scope-${params.level ?? ''}-${params.flashcardId ?? ''}`}
          cards={cards}
          onReview={review}
          hasMoreCards={false}
          onLoadMore={noMoreCards}
          onExit={exit}
          onOpenDictionary={openDictionary}
        />
      ) : (
        <StudySession
          key="all-due"
          cards={toStudyCards(due.data!.items)}
          onReview={review}
          hasMoreCards={due.data!.total > due.data!.items.length}
          onLoadMore={loadMore}
          onExit={exit}
          onOpenDictionary={openDictionary}
        />
      )}
    </View>
  );
}
