import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { wordDetailApi, wordDetailQueryKey } from '@/src/features/vocab/detail-api';
import { WordDetailSkeleton } from '@/src/features/vocab/components/word-detail/word-detail-skeleton';
import { WordDetailView } from '@/src/features/vocab/components/word-detail/word-detail-view';
import { ApiError } from '@/src/lib/api-client';
import { colors } from '@/src/theme';

const param = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** Full entry of one vocabulary item. Route: /flashcards/word/[id], optional senseId highlights one meaning. */
export default function WordDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[]; senseId?: string | string[] }>();
  const id = param(params.id) ?? '';
  const senseId = param(params.senseId);
  const detail = useQuery({
    queryKey: wordDetailQueryKey(id),
    queryFn: ({ signal }) => wordDetailApi.get(id, signal),
    enabled: id.length > 0,
    staleTime: 300_000,
    retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
  });
  const notFound = !id || (detail.error instanceof ApiError && (detail.error.status === 404 || detail.error.status === 400));

  return (
    <View className="flex-1 bg-canvas">
      <BackHeader title={detail.data?.lemma ?? 'Chi tiết từ vựng'} fallbackHref="/(tabs)/flashcards" />
      {detail.isPending && id ? <WordDetailSkeleton /> : null}
      {notFound ? (
        <View className="items-center gap-2 p-8">
          <SearchX size={32} color={colors.muted} />
          <Text weight="bold" className="text-base text-ink">Không tìm thấy từ vựng này</Text>
          <Text className="text-center text-sm text-muted">Từ có thể đã bị xoá hoặc đường dẫn không chính xác.</Text>
        </View>
      ) : null}
      {detail.isError && !notFound ? (
        <View className="gap-3 p-5">
          <Text accessibilityRole="alert" className="text-sm text-danger">{detail.error.message}</Text>
          <Button label="Thử lại" variant="secondary" onPress={() => void detail.refetch()} />
        </View>
      ) : null}
      {detail.data ? <WordDetailView word={detail.data} senseId={senseId} /> : null}
    </View>
  );
}
