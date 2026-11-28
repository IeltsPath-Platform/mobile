import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { colors } from '@/src/theme';

import { placementApi, type PlacementHistoryItem } from './api';
import { POOL_META } from './model';
import { formatTakenAt } from './report';

/**
 * Past placement tests, newest first; a row opens that test's report. Renders nothing before the first test.
 * `fallbackAttemptId` keeps the latest report reachable when the history cannot be loaded.
 */
export function PlacementHistory({ onOpen, fallbackAttemptId }: { onOpen: (attemptId: string) => void; fallbackAttemptId: string | null }) {
  const history = useInfiniteQuery({
    queryKey: ['placement', 'history'],
    queryFn: ({ pageParam, signal }) => placementApi.history(pageParam, signal),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    staleTime: 0,
  });
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];

  if (!items.length) {
    return history.isError && fallbackAttemptId ? (
      <Group>
        <Row first title="Bài gần nhất của bạn" detail="Xem kết quả chi tiết" onPress={() => onOpen(fallbackAttemptId)} />
      </Group>
    ) : null;
  }

  return (
    <Group>
      {items.map((item, index) => (
        <Row key={item.attemptId} first={index === 0} title={formatTakenAt(item.submittedAt)} detail={detailOf(item)} band={bandOf(item)} onPress={() => onOpen(item.attemptId)} />
      ))}
      {history.hasNextPage ? (
        <Pressable
          onPress={() => void history.fetchNextPage()}
          disabled={history.isFetchingNextPage}
          accessibilityRole="button"
          className="min-h-12 items-center justify-center active:opacity-70"
          style={{ borderTopWidth: 1, borderTopColor: colors.line }}>
          {history.isFetchingNextPage ? <ActivityIndicator color={colors.accent} /> : <Text weight="bold" className="text-sm" style={{ color: colors.accentDeep }}>Xem thêm</Text>}
        </Pressable>
      ) : null}
    </Group>
  );
}

const bandOf = (item: PlacementHistoryItem) => (item.graded && item.overallBand != null ? item.overallBand.toFixed(1) : '–');

function detailOf(item: PlacementHistoryItem) {
  const level = item.pool ? POOL_META[item.pool].title : 'Đề cũ';
  if (!item.graded) return `${level} · đang chấm`;
  return item.partial ? `${level} · chưa đủ 4 kỹ năng` : level;
}

function Group({ children }: { children: ReactNode }) {
  return (
    <View className="mt-7">
      <Text weight="extrabold" className="mb-2 text-base">Kết quả trước đây</Text>
      <View className="overflow-hidden rounded-2xl bg-surface" style={{ borderWidth: 1.5, borderColor: colors.line }}>{children}</View>
    </View>
  );
}

function Row({ title, detail, band, first, onPress }: { title: string; detail: string; band?: string; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}${band && band !== '–' ? `, band ${band}` : ''}`}
      className="min-h-16 flex-row items-center gap-3 px-4 py-3 active:opacity-70"
      style={first ? undefined : { borderTopWidth: 1, borderTopColor: colors.line }}>
      <View className="flex-1">
        <Text weight="extrabold" className="text-[15px]">{title}</Text>
        <Text className="text-[13px] text-muted">{detail}</Text>
      </View>
      {band ? <Text weight="black" className="text-xl" style={{ color: colors.accentDeep }}>{band}</Text> : null}
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}
