import { ScrollView, View } from 'react-native';

import { Button } from '@/src/components/ui/button';
import { Card } from '@/src/components/ui/card';
import { OwlMascot } from '@/src/components/ui/owl-mascot';
import { Text } from '@/src/components/ui/text';
import type { ReviewSummary as Summary } from '../quiz/summary';

type MissedWord = { id: string; front: string; meaning: string };

type ReviewSummaryProps = {
  summary: Summary<MissedWord>;
  /** Error from loading the next batch, if any. */
  error?: string;
  hasMoreCards?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  /** "Ôn lại từ sai" — a new session with only the missed cards. */
  onRetryMissed: () => void;
  /** "Về sổ từ" */
  onExit: () => void;
  /** "Tra từ điển" */
  onOpenDictionary?: () => void;
};

/** End-of-session result: accuracy, the words that were missed and what to do next. */
export function ReviewSummary({
  summary,
  error,
  hasMoreCards,
  loadingMore,
  onLoadMore,
  onRetryMissed,
  onExit,
  onOpenDictionary,
}: ReviewSummaryProps) {
  const { total, correct, percent, missed } = summary;
  return (
    <ScrollView className="flex-1" contentContainerClassName="px-5 pb-10 pt-6">
      <View className="items-center">
        <OwlMascot mood={percent >= 60 ? 'cheer' : 'wave'} size={120} />
        <Text weight="black" className="mt-3 text-3xl">
          Hoàn thành lượt ôn
        </Text>
        <Text
          accessibilityLabel={`Chính xác ${percent} phần trăm, đúng ${correct} trên ${total} thẻ`}
          weight="black"
          className="mt-3 text-5xl text-accent-deep"
        >
          {percent}%
        </Text>
        <Text className="mt-1 text-base text-muted">
          Đúng {correct}/{total} thẻ ngay lần đầu
        </Text>
      </View>

      {missed.length ? (
        <View className="mt-6">
          <Text weight="bold" className="mb-2 text-sm uppercase tracking-wide text-muted">
            Từ cần ôn lại ({missed.length})
          </Text>
          <Card className="gap-3">
            {missed.map((word) => (
              <View key={word.id} className="min-h-[44px] justify-center">
                <Text weight="bold" className="text-base text-ink">
                  {word.front}
                </Text>
                <Text className="text-sm text-muted">{word.meaning}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : (
        <Text className="mt-6 text-center text-base text-muted">Bạn không sai từ nào. Tuyệt vời!</Text>
      )}

      <View className="mt-6 gap-3">
        {error ? (
          <Text accessibilityRole="alert" className="text-sm text-danger">
            {error}
          </Text>
        ) : null}
        {missed.length ? <Button label="Ôn lại từ sai" onPress={onRetryMissed} /> : null}
        {hasMoreCards && onLoadMore ? (
          <Button
            variant={missed.length ? 'secondary' : 'primary'}
            label={loadingMore ? 'Đang tải…' : 'Tiếp tục với thẻ còn lại'}
            loading={loadingMore}
            disabled={loadingMore}
            onPress={onLoadMore}
          />
        ) : null}
        <Button variant="secondary" label="Về sổ từ" onPress={onExit} />
        {onOpenDictionary ? <Button variant="secondary" label="Tra từ điển" onPress={onOpenDictionary} /> : null}
      </View>
    </ScrollView>
  );
}
