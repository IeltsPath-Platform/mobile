import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { NextPageFooter } from '@/src/components/ui/next-page-footer';
import { StaleNotice } from '@/src/components/ui/stale-notice';
import { Text } from '@/src/components/ui/text';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

import { listMyAiResultReports, type AiResultReportListItem } from './api';
import { AI_REPORTS_LIST_KEY } from './report-panel';
import { openReportedResult } from './open-reported-result';
import { STATUS_LABEL, SUBJECT_LABEL, reasonLabel, reportTitle, subjectRoute } from './view';
import { dateText } from '@/src/lib/dates';

// A function, not a table: `colors` follows the theme and must be read at render.
const statusColor = (status: AiResultReportListItem['status']) => (status === 'ACCEPTED' ? colors.success : status === 'DISMISSED' ? colors.danger : colors.accentWarm);

/** The learner's reports of AI-graded results, newest first; a row opens the result it reports when the app has that screen. */
export function AiReportList() {
  const insets = useSafeAreaInsets();
  const query = useInfiniteQuery({
    queryKey: AI_REPORTS_LIST_KEY,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => listMyAiResultReports(pageParam, 20, signal),
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];

  if (query.isPending) return <ActivityIndicator className="py-10" color={colors.accent} />;
  if (query.isError && !rows.length) {
    return <EmptyState title="Chưa tải được báo cáo" message={safeErrorMessage(query.error, 'Vui lòng thử lại.')} mood="oops" action={<Button label="Thử lại" variant="secondary" onPress={() => void query.refetch()} />} />;
  }
  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <ReportRow item={item} />}
      contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: insets.bottom + 24, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage} onRefresh={() => void query.refetch()} tintColor={colors.accent} />}
      onEndReached={() => { if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) void query.fetchNextPage(); }}
      ListHeaderComponent={
        <View className="gap-2.5">
          {rows.length && query.isRefetchError ? <StaleNotice retrying={query.isRefetching} onRetry={() => void query.refetch()} /> : null}
          <Text className="text-sm leading-5 text-muted">Báo cáo bạn gửi khi thấy kết quả AI chấm chưa đúng. Giáo viên trả lời trong khoảng 72 giờ.</Text>
        </View>
      }
      ListFooterComponent={<NextPageFooter loading={query.isFetchingNextPage} failed={query.isFetchNextPageError} onRetry={() => void query.fetchNextPage()} />}
      ListEmptyComponent={<EmptyState title="Bạn chưa gửi báo cáo nào" message="Mở một bài Writing hoặc Speaking đã chấm, kéo xuống cuối và chọn Báo cáo kết quả nếu thấy AI chấm chưa đúng." />}
    />
  );
}

function ReportRow({ item }: { item: AiResultReportListItem }) {
  // A test essay can be opened when its attempt is known; openReportedResult checks it is a placement test.
  const openable = Boolean(subjectRoute(item.subjectType, item.subjectId)) || (item.subjectType === 'ASSESSMENT_ESSAY' && Boolean(item.attemptId));
  const color = statusColor(item.status);
  const body = (
    <>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text weight="extrabold" className="text-xs text-muted">{SUBJECT_LABEL[item.subjectType] ?? 'Bài làm'} · {dateText(item.createdAt)}</Text>
          <View className="rounded-full px-2 py-0.5" style={{ backgroundColor: colors.canvas }}>
            <Text weight="bold" className="text-[11px]" style={{ color }}>{STATUS_LABEL[item.status]}</Text>
          </View>
        </View>
        <Text weight="bold" numberOfLines={2} className="text-sm text-ink">{reportTitle(item)}</Text>
        <Text className="text-xs text-muted">Lý do: {reasonLabel(item.reason)}{item.status === 'ACCEPTED' && item.refundedPoints > 0 ? ` · Hoàn ${item.refundedPoints} point` : ''}</Text>
        {item.resolutionNote ? <Text numberOfLines={3} className="text-xs leading-4 text-ink">Giáo viên: {item.resolutionNote}</Text> : null}
      </View>
      {openable ? <ChevronRight size={18} color={colors.muted} /> : null}
    </>
  );
  const frame = { borderWidth: 2, borderColor: colors.line } as const;
  if (!openable) return <View className="flex-row items-center gap-3 rounded-3xl bg-surface p-4" style={frame}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={() => void openReportedResult(item)} className="flex-row items-center gap-3 rounded-3xl bg-surface p-4 active:opacity-80" style={frame}>
      {body}
    </Pressable>
  );
}
