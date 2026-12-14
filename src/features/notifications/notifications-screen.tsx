import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { Bell, CheckCheck, Settings, Trash2 } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, SectionList, View } from 'react-native';

import { useTabBarScrollHandler } from '@/src/components/navigation/tab-reselect-context';
import { Button } from '@/src/components/ui/button';
import { EmptyState } from '@/src/components/ui/empty-state';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Text } from '@/src/components/ui/text';
import { openReportedResult } from '@/src/features/ai-report/open-reported-result';
import { ApiError } from '@/src/lib/api-client';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';
import { useTheme } from '@/src/theme/app-theme';

import { notificationHasNext, notificationKeys, notificationsApi, type Notification } from './api';
import { isReadNotification, removeNotifications } from './notification-cache';
import { openTeacherReview } from './open-teacher-review';
import { PREMIUM_NOTICE_EVENTS, RESULT_READY, resultReadyRoute } from './push-notifications';
import { timeAgo } from './time-ago';
import { useUnread } from './use-unread';

const notificationsKey = notificationKeys.list;
const unreadKey = notificationKeys.unread;
/** The list is only re-requested on focus once it is older than this, so tab switches never flash a spinner. */
const FOCUS_REFRESH_AFTER_MS = 30_000;

/** Community is gone from the app, but the web app can still send follows and reactions: they are shown as plain text. */
const communityLabels: Record<string, string> = {
  'community.post-commented.v1': 'đã bình luận về bài viết của bạn',
  'community.comment-replied.v1': 'đã trả lời bình luận của bạn',
  'community.comment-mentioned.v1': 'đã nhắc đến bạn trong bình luận',
  'community.post-reacted.v1': 'đã bày tỏ cảm xúc về bài viết của bạn',
  'community.user-followed.v1': 'đã bắt đầu theo dõi bạn',
};


/** Notifications sent by the system (grading, Premium, results) have no person behind them; same wording as the web app. */
const systemTexts: Record<string, string> = {
  'assessment.grading-completed.v1': 'Giáo viên đã chấm xong bài của bạn. Chạm để xem nhận xét.',
  'assessment.grading-overdue.v1': 'Giáo viên chưa chấm bài của bạn sau 48 giờ. Chạm để chờ tiếp hoặc đổi giáo viên.',
  'assessment.grading-requested.v1': 'Có bài mới chờ bạn chấm (hạn 48 giờ).',
  'assessment.grading-due-soon.v1': 'Có bài sắp quá hạn chấm (còn khoảng 12 giờ). Hãy ưu tiên chấm.',
  'assessment.grading-cancelled.v1': 'Chưa có giáo viên chấm xong bài của bạn. Phí chấm bài (point hoặc lượt chấm) đã được hoàn lại.',
  'assessment.result-ready.v1': 'Kết quả bài thi của bạn đã sẵn sàng.',
  'access.subscription-granted.v1': 'Bạn đã được nâng cấp Premium.',
  'access.subscription-expiry-notice.v1': 'Gói Premium của bạn sắp hết hạn hoặc đã hết hạn.',
  'library.vocabulary-review-due.v1': 'Bạn có từ vựng đến hạn ôn. Chạm để mở Flashcards.',
  'learning.ai-result-report-resolved.v1': 'Giáo viên đã trả lời báo cáo kết quả AI chấm của bạn.',
};

const AI_REPORT_RESOLVED = 'learning.ai-result-report-resolved.v1';
const TEACHER_REVIEW_EVENTS = new Set(['assessment.grading-completed.v1', 'assessment.grading-overdue.v1']);
/** A notice that carries its own text is shown with it; the others use the app's wording of their type. */
const noticeText = (item: Notification) => {
  const own = [item.title, item.body].filter((part): part is string => Boolean(part?.trim())).join('. ');
  if (own) return own;
  if (item.eventType.startsWith('community.')) {
    return `${item.actor?.displayName?.trim() || 'Một thành viên'} ${communityLabels[item.eventType] ?? 'đã tương tác với bạn trong cộng đồng'}.`;
  }
  return systemTexts[item.eventType] ?? 'Bạn có thông báo mới.';
};

/** 2px frame with a 4px bottom edge; the highlighted variant switches to the accent palette. */
function frameStyle(highlighted = false) {
  return {
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: highlighted ? colors.accent : colors.line,
    borderBottomColor: highlighted ? colors.accentShade : colors.edge,
    backgroundColor: highlighted ? colors.accentSoft : colors.surface,
  };
}

type Section = { title: string; data: Notification[] };
type Filter = 'all' | 'unread';

/** Stable day buckets: marking one as read never moves it between sections. */
function groupByDay(items: Notification[]): Section[] {
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const startOfWeek = startOfToday - 6 * 86_400_000;
  const buckets: Section[] = [
    { title: 'Hôm nay', data: [] },
    { title: '7 ngày qua', data: [] },
    { title: 'Trước đó', data: [] },
  ];
  for (const item of items) {
    const at = new Date(item.createdAt).getTime();
    (at >= startOfToday ? buckets[0] : at >= startOfWeek ? buckets[1] : buckets[2]).data.push(item);
  }
  return buckets.filter((bucket) => bucket.data.length > 0);
}

const NotificationRow = memo(function NotificationRow({ item, onOpen, onDelete }: { item: Notification; onOpen: (item: Notification) => void; onDelete: (item: Notification) => void }) {
  const unread = !item.readAt;
  const spoken = noticeText(item);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Chưa đọc. ' : ''}${spoken}`}
      accessibilityHint="Nhấn giữ để xóa thông báo"
      onPress={() => onOpen(item)}
      onLongPress={() => onDelete(item)}
      className="mx-4 mb-2.5 min-h-[80px] flex-row items-center rounded-3xl px-4 py-3 active:opacity-80"
      style={frameStyle(unread)}>
      <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: colors.accentSoft }}>
        <Bell size={22} color={colors.accentDeep} />
      </View>
      <View className="ml-3.5 flex-1">
        {item.title?.trim() ? (
          <Text className="text-base leading-[22px] text-ink" numberOfLines={3}>
            <Text weight="black">{item.title.trim()}</Text>
            {item.body?.trim() ? `\n${item.body.trim()}` : ''}
          </Text>
        ) : <Text className="text-base leading-[22px] text-ink" numberOfLines={3}>{spoken}</Text>}
        <Text weight="bold" className="mt-1 text-xs" style={{ color: unread ? colors.accentDeep : colors.muted }}>{timeAgo(item.createdAt)}</Text>
      </View>
      {unread ? <View className="ml-3 h-3 w-3 rounded-full" style={{ backgroundColor: colors.accent }} /> : null}
    </Pressable>
  );
});

function IconAction({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-12 w-12 items-center justify-center rounded-2xl active:opacity-70"
      style={frameStyle()}>
      {children}
    </Pressable>
  );
}

export function NotificationsScreen() {
  useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const handleTabBarScroll = useTabBarScrollHandler();
  const [filter, setFilter] = useState<Filter>('all');
  const [pulling, setPulling] = useState(false);
  const list = useInfiniteQuery({
    queryKey: notificationsKey,
    queryFn: ({ pageParam }) => notificationsApi.list(Number(pageParam), 20),
    initialPageParam: 0 as number,
    getNextPageParam: (last, pages) => (notificationHasNext(last, 20) ? pages.length : undefined),
    staleTime: FOCUS_REFRESH_AFTER_MS,
  });
  const unread = useUnread();
  const unreadCount = unread.data?.count ?? 0;

  // Resync quietly when the tab regains focus, but only if the list is old: no spinner, no re-request on every tap.
  useFocusEffect(useCallback(() => {
    const updatedAt = queryClient.getQueryState(notificationsKey)?.dataUpdatedAt;
    if (!updatedAt || Date.now() - updatedAt < FOCUS_REFRESH_AFTER_MS) return;
    void queryClient.invalidateQueries({ queryKey: notificationsKey }, { cancelRefetch: false });
    void queryClient.invalidateQueries({ queryKey: unreadKey }, { cancelRefetch: false });
  }, [queryClient]));

  // A notification that arrives while the tab is open raises the badge: bring it into the list without a pull.
  const seenUnread = useRef(unread.data?.count);
  useEffect(() => {
    const before = seenUnread.current;
    seenUnread.current = unread.data?.count;
    if (before !== undefined && unreadCount > before) void queryClient.invalidateQueries({ queryKey: notificationsKey }, { cancelRefetch: false });
  }, [queryClient, unread.data?.count, unreadCount]);

  const sections = useMemo(() => {
    const all = list.data?.pages.flat() ?? [];
    return groupByDay(filter === 'unread' ? all.filter((item) => !item.readAt) : all);
  }, [list.data, filter]);

  // Only a deliberate pull shows the refresh spinner.
  const { refetch: refetchList } = list;
  const { refetch: refetchUnread } = unread;
  const refresh = useCallback(async () => {
    setPulling(true);
    try {
      await Promise.all([refetchList(), refetchUnread()]);
    } finally {
      setPulling(false);
    }
  }, [refetchList, refetchUnread]);

  const markAll = useCallback(async () => {
    await queryClient.cancelQueries({ queryKey: notificationsKey });
    await queryClient.cancelQueries({ queryKey: unreadKey });
    const previousList = queryClient.getQueryData<InfiniteData<Notification[]>>(notificationsKey);
    const previousUnread = queryClient.getQueryData<{ count: number }>(unreadKey);
    const readAt = new Date().toISOString();
    haptics.tap();
    queryClient.setQueryData<InfiniteData<Notification[]>>(notificationsKey, (data) => data && ({
      ...data, pages: data.pages.map((page) => page.map((row) => (row.readAt ? row : { ...row, readAt }))),
    }));
    queryClient.setQueryData(unreadKey, { count: 0 });
    try {
      await notificationsApi.markAll();
    } catch (error) {
      queryClient.setQueryData(notificationsKey, previousList);
      queryClient.setQueryData(unreadKey, previousUnread);
      haptics.error();
      Alert.alert('Chưa thể cập nhật', error instanceof Error ? error.message : 'Vui lòng thử lại.');
    }
  }, [queryClient]);

  const deleting = useRef(false);
  const hasRead = useMemo(() => (list.data?.pages.flat() ?? []).some(isReadNotification), [list.data]);

  /** Removes rows right away, restores them if the server rejects, and resyncs paging afterwards. */
  const deleteOptimistically = useCallback(async (
    shouldRemove: (row: Notification) => boolean,
    request: () => Promise<unknown>,
    failureTitle: string,
  ) => {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await queryClient.cancelQueries({ queryKey: notificationsKey });
      await queryClient.cancelQueries({ queryKey: unreadKey });
      const previousList = queryClient.getQueryData<InfiniteData<Notification[]>>(notificationsKey);
      const previousUnread = queryClient.getQueryData<{ count: number }>(unreadKey);
      const removedUnread = (previousList?.pages.flat() ?? []).filter((row) => shouldRemove(row) && !row.readAt).length;
      queryClient.setQueryData<InfiniteData<Notification[]>>(notificationsKey, (data) => removeNotifications(data, shouldRemove));
      if (removedUnread > 0) queryClient.setQueryData<{ count: number }>(unreadKey, (data) => data && ({ count: Math.max(0, data.count - removedUnread) }));
      try {
        await request();
        haptics.tap();
      } catch (error) {
        // 404 means it is already gone on the server, which is the state the user asked for.
        if (!(error instanceof ApiError && error.status === 404)) {
          queryClient.setQueryData(notificationsKey, previousList);
          queryClient.setQueryData(unreadKey, previousUnread);
          haptics.error();
          Alert.alert(failureTitle, error instanceof Error ? error.message : 'Vui lòng thử lại.');
        }
      } finally {
        // Pages shrink after a delete, so reload them to keep cursor paging correct.
        void queryClient.invalidateQueries({ queryKey: notificationsKey }, { cancelRefetch: false });
        void queryClient.invalidateQueries({ queryKey: unreadKey }, { cancelRefetch: false });
      }
    } finally {
      deleting.current = false;
    }
  }, [queryClient]);

  const confirmDelete = useCallback((item: Notification) => {
    haptics.tap();
    Alert.alert('Xóa thông báo?', 'Thông báo này sẽ bị xóa khỏi hộp thư của bạn.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void deleteOptimistically((row) => row.id === item.id, () => notificationsApi.delete(item.id), 'Không thể xóa thông báo') },
    ]);
  }, [deleteOptimistically]);

  const confirmDeleteRead = useCallback(() => {
    Alert.alert('Xóa thông báo đã đọc?', 'Tất cả thông báo đã đọc sẽ bị xóa. Thông báo chưa đọc được giữ lại.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => void deleteOptimistically(isReadNotification, () => notificationsApi.deleteRead(), 'Không thể xóa thông báo đã đọc') },
    ]);
  }, [deleteOptimistically]);

  const openNotification = useCallback((item: Notification) => {
    if (!item.readAt) {
      // Reflect the read state immediately and mark read in the background; navigation never waits on it.
      void (async () => {
        await queryClient.cancelQueries({ queryKey: notificationsKey });
        await queryClient.cancelQueries({ queryKey: unreadKey });
        const readAt = new Date().toISOString();
        queryClient.setQueryData<InfiniteData<Notification[]>>(notificationsKey, (data) => data && ({
          ...data, pages: data.pages.map((page) => page.map((row) => (row.id === item.id ? { ...row, readAt } : row))),
        }));
        queryClient.setQueryData<{ count: number }>(unreadKey, (data) => data && ({ count: Math.max(0, data.count - 1) }));
        try {
          await notificationsApi.markRead(item.id);
        } catch {
          void queryClient.invalidateQueries({ queryKey: notificationsKey });
          void queryClient.invalidateQueries({ queryKey: unreadKey });
        }
      })();
    }
    if (item.eventType === 'library.vocabulary-review-due.v1') {
      router.push('/(tabs)/flashcards' as never);
      return;
    }
    // An examiner finished, or is late with, a review: open that answer (the list when it cannot be found).
    if (TEACHER_REVIEW_EVENTS.has(item.eventType)) {
      void openTeacherReview(item.gradingJobId);
      return;
    }
    if (item.eventType === AI_REPORT_RESOLVED) {
      // The reported result: a practice result, the placement report of a test essay, else the list of reports.
      void openReportedResult(item.data ?? {});
      return;
    }
    if (item.eventType === RESULT_READY) {
      router.push(resultReadyRoute(item.data) as never);
      return;
    }
    if (PREMIUM_NOTICE_EVENTS.has(item.eventType)) {
      router.push('/(tabs)/account' as never);
      return;
    }
    // The other notices have no screen of their own: opening one only marks it read.
  }, [queryClient, router]);

  let empty: React.ReactElement;
  if (list.isPending) {
    empty = (
      <View className="gap-3 px-4 pt-3" accessibilityLabel="Đang tải thông báo" accessibilityRole="progressbar">
        {[0, 1, 2, 3].map((row) => (
          <View key={row} className="flex-row items-center rounded-3xl p-4" style={frameStyle()}>
            <Skeleton width={48} height={48} radius={24} />
            <View className="ml-3.5 flex-1 gap-2"><Skeleton height={14} /><Skeleton height={10} width="40%" /></View>
          </View>
        ))}
      </View>
    );
  } else if (list.isError) {
    empty = (
      <EmptyState
        framed={false}
        mood="oops"
        title="Ối, chưa tải được thông báo"
        message={list.error instanceof Error ? list.error.message : 'Hãy kiểm tra kết nối rồi thử lại.'}
        action={<Button label="Thử lại" onPress={() => void refresh()} />}
      />
    );
  } else {
    empty = (
      <EmptyState
        framed={false}
        mood={filter === 'unread' ? 'cheer' : 'wave'}
        title={filter === 'unread' ? 'Bạn đã đọc hết rồi!' : 'Chưa có thông báo'}
        message={filter === 'unread' ? 'Không còn thông báo nào chưa đọc.' : 'Kết quả chấm bài, nhắc ôn từ vựng và tin về Premium sẽ hiện ở đây.'}
      />
    );
  }

  const actions = (
    <>
      {unreadCount > 0 ? (
        <IconAction label="Đánh dấu tất cả là đã đọc" onPress={() => void markAll()}>
          <CheckCheck size={22} color={colors.accentDeep} />
        </IconAction>
      ) : null}
      {hasRead ? (
        <IconAction label="Xóa thông báo đã đọc" onPress={confirmDeleteRead}>
          <Trash2 size={22} color={colors.ink} />
        </IconAction>
      ) : null}
      <IconAction label="Tuỳ chọn thông báo" onPress={() => router.push('/notification-preferences' as never)}>
        <Settings size={22} color={colors.ink} />
      </IconAction>
    </>
  );

  return (
    <View className="flex-1 bg-canvas">
      <Text accessibilityRole="header" weight="black" className="px-5 pt-2 text-[28px] text-ink">
        Thông báo
      </Text>
      <View className="flex-row items-center gap-2 px-4 pb-2 pt-3">
        {(
          [
            { id: 'all', label: 'Tất cả' },
            { id: 'unread', label: unreadCount > 0 ? `Chưa đọc (${unreadCount})` : 'Chưa đọc' },
          ] as const
        ).map((option) => {
          const selected = filter === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setFilter(option.id)}
              className="min-h-12 flex-1 items-center justify-center rounded-2xl active:opacity-80"
              style={frameStyle(selected)}>
              <Text weight="extrabold" style={{ color: selected ? colors.accentDeep : colors.muted }}>{option.label}</Text>
            </Pressable>
          );
        })}
        {actions}
      </View>
      <SectionList<Notification, Section>
        sections={sections}
        onScroll={handleTabBarScroll}
        scrollEventThrottle={16}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <NotificationRow item={item} onOpen={openNotification} onDelete={confirmDelete} />}
        renderSectionHeader={({ section }) => (
          <Text weight="black" className="bg-canvas px-5 pb-2 pt-3 text-lg text-ink">{section.title}</Text>
        )}
        stickySectionHeadersEnabled
        ListEmptyComponent={empty}
        ListFooterComponent={
          <>
            {list.isFetchingNextPage ? <ActivityIndicator className="py-4" color={colors.accent} /> : null}
            {list.isFetchNextPageError ? <Pressable onPress={() => void list.fetchNextPage()} className="min-h-12 items-center justify-center"><Text weight="bold" className="text-accent">Thử tải lại</Text></Pressable> : null}
          </>
        }
        onEndReached={() => { if (list.hasNextPage && !list.isFetchingNextPage && !list.isFetchNextPageError) void list.fetchNextPage(); }}
        onEndReachedThreshold={0.5}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        contentContainerClassName="pb-28"
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void refresh()} tintColor={colors.accent} />}
      />
    </View>
  );
}
