import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, View, type FlatList as NativeFlatList, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { interpolate, runOnJS, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { Button } from '@/src/components/ui/button';
import { EmptyState as SharedEmptyState } from '@/src/components/ui/empty-state';
import type { OwlMood } from '@/src/components/ui/owl-mascot';
import { Skeleton } from '@/src/components/ui/skeleton';
import { Text } from '@/src/components/ui/text';
import { useAuth, useCurrentUser } from '@/src/features/auth/auth-provider';
import { communityApi, type CommunityPost } from '@/src/features/community/api';
import { PostRow } from '@/src/features/community/components/post-row';
import { CommunityAvatar } from '@/src/features/community/components/community-image';
import { usePostMenu } from '@/src/features/community/components/post-menu';
import { dedupePosts } from '@/src/features/community/format';
import { haptics } from '@/src/lib/haptics';
import { colors } from '@/src/theme';
import { useTabBarOffsetHandler, useTabReselect } from '@/src/components/navigation/tab-reselect-context';

type Scope = 'ALL' | 'FOLLOWING';

const SCOPES: { key: Scope; label: string }[] = [
  { key: 'ALL', label: 'Khám phá' },
  { key: 'FOLLOWING', label: 'Đang theo dõi' },
];

export default function CommunityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const listRef = useRef<NativeFlatList<CommunityPost>>(null);
  const handleTabBarOffset = useTabBarOffsetHandler();
  const insets = useSafeAreaInsets();
  const refreshPrimed = useRef(false);
  const { authEnabled, status } = useAuth();
  const user = useCurrentUser();
  const signedIn = authEnabled && status === 'authenticated';
  const userId = user.data?.id;
  const ownProfile = useQuery({ queryKey: ['community', 'profile', user.data?.id], queryFn: () => communityApi.profile(user.data!.id), enabled: signedIn && Boolean(user.data?.id), staleTime: 5 * 60_000 });

  const [scope, setScope] = useState<Scope>('ALL');
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const manualRefreshInFlight = useRef(false);
  const initialHeaderHeight = insets.top + 56 + (signedIn ? 64 : 0);
  const [headerHeight, setHeaderHeight] = useState(initialHeaderHeight);
  const headerHeightShared = useSharedValue(initialHeaderHeight);
  const headerReveal = useSharedValue(initialHeaderHeight);
  const previousScrollOffset = useSharedValue(0);
  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerHeightShared.value > 0 ? interpolate(headerReveal.value, [0, headerHeightShared.value], [0, 1]) : 1,
    transform: [{ translateY: headerReveal.value - headerHeightShared.value }],
  }));

  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    if (nextHeight <= 0) return;
    setHeaderHeight((current) => current === nextHeight ? current : nextHeight);
    const wasVisible = headerReveal.value >= headerHeightShared.value - 1;
    headerHeightShared.set(nextHeight);
    headerReveal.set(wasVisible ? nextHeight : Math.min(headerReveal.value, nextHeight));
  }, [headerHeightShared, headerReveal]);

  const onFeedScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      const offset = Math.max(0, event.contentOffset.y);
      const delta = offset - previousScrollOffset.value;
      previousScrollOffset.set(offset);
      if (offset <= 0) {
        headerReveal.set(headerHeightShared.value);
      } else if (Math.abs(delta) > 0.2) {
        headerReveal.set(Math.max(0, Math.min(headerHeightShared.value, headerReveal.value - delta)));
      }
      runOnJS(handleTabBarOffset)(offset);
    },
  }, [handleTabBarOffset]);

  const feed = useInfiniteQuery({
    queryKey: ['community', 'feed', scope],
    enabled: signedIn,
    staleTime: 45_000,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => communityApi.feed(pageParam, scope),
    getNextPageParam: (last) => (last.hasNext ? last.nextCursor ?? undefined : undefined),
  });

  const refreshFeedFromTop = useCallback(() => {
    if (!refreshPrimed.current) {
      refreshPrimed.current = true;
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
      return;
    }

    refreshPrimed.current = false;
    if (feed.isFetching || manualRefreshInFlight.current) return;
    const key = ['community', 'feed', scope] as const;
    manualRefreshInFlight.current = true;
    setManualRefreshing(true);
    void communityApi.feed(undefined, scope)
      .then((firstPage) => {
        queryClient.setQueryData(key, (current: typeof feed.data) => current
          ? { ...current, pages: [firstPage], pageParams: [undefined] }
          : { pages: [firstPage], pageParams: [undefined] });
      })
      .catch((error: unknown) => {
        Alert.alert('Chưa thể làm mới bảng tin', error instanceof Error ? error.message : 'Vui lòng thử lại.');
      })
      .finally(() => {
        manualRefreshInFlight.current = false;
        setManualRefreshing(false);
      });
  }, [feed.isFetching, queryClient, scope]);

  useTabReselect('community', refreshFeedFromTop);

  // Tabs stay mounted while navigating elsewhere. Refresh stale pages on return
  // without clearing the cached feed or moving the user's scroll position.
  useFocusEffect(
    useCallback(() => {
      refreshPrimed.current = false;
      headerReveal.set(headerHeightShared.value);
      if (!signedIn) return;
      // Refresh only the first page of stale active feeds; refetchQueries would re-request every loaded page.
      for (const cached of queryClient.getQueryCache().findAll({ queryKey: ['community', 'feed'], type: 'active', stale: true })) {
        if (cached.state.fetchStatus === 'fetching' || !cached.state.data) continue;
        const [, , feedScope] = cached.queryKey as readonly [string, string, Scope];
        void communityApi.feed(undefined, feedScope)
          .then((firstPage) => {
            queryClient.setQueryData(cached.queryKey, (current: typeof feed.data) => current
              ? { ...current, pages: [firstPage, ...current.pages.slice(1)] }
              : current);
          })
          .catch(() => { /* background refresh; the cached feed stays visible and pull-to-refresh reports errors */ });
      }
      if (userId) {
        void queryClient.refetchQueries({
          queryKey: ["community", "profile", userId],
          type: 'active',
          stale: true,
        });
      }
      return () => { refreshPrimed.current = false; };
    }, [headerHeightShared, headerReveal, queryClient, signedIn, userId]),
  );

  const posts = useMemo(() => dedupePosts(feed.data?.pages), [feed.data]);

  const menu = usePostMenu(user.data?.id);
  const openProfile = useCallback((id: string) => router.push(`/community/users/${id}` as never), [router]);
  const openOwnProfile = () => { if (user.data?.id) { haptics.tap(); openProfile(user.data.id); } };
  const openAchievements = () => router.push('/achievements' as never);

  const listHeader = (
    <View className="bg-canvas">
      <View className="flex-row gap-2 px-4 pb-3 pt-2">
        {SCOPES.map(({ key, label }) => {
          const active = scope === key;
          return (
            <Pressable
              key={key}
              onPress={() => { if (!active) { haptics.select(); setScope(key); } }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className="min-h-12 flex-1 items-center justify-center rounded-2xl active:opacity-80"
              style={{ borderWidth: 2, borderBottomWidth: 4, borderColor: active ? colors.accent : colors.line, borderBottomColor: active ? colors.accentShade : colors.edge, backgroundColor: active ? colors.accentSoft : colors.surface }}>
              <Text weight="extrabold" className="text-[15px]" style={{ color: active ? colors.accentDeep : colors.muted }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  let empty: React.ReactElement | null = null;
  if (!signedIn) {
    empty = status === 'loading'
      ? <FeedSkeleton />
      : (
        <EmptyState
          title="Học cùng người khác sẽ vui hơn"
          body="Đăng nhập để xem thành tích của bạn học và chia sẻ thành tích của chính mình."
          action={<Button label="Đăng nhập" onPress={() => router.push('/(auth)/login' as never)} />}
        />
      );
  } else if (feed.isPending) {
    empty = <FeedSkeleton />;
  } else if (feed.isError) {
    empty = (
      <EmptyState
        mood="oops"
        title="Ối, chưa tải được bảng tin"
        body={feed.error instanceof Error ? feed.error.message : 'Hãy kiểm tra kết nối rồi thử lại.'}
        action={<Button label="Thử lại" onPress={() => void feed.refetch()} />}
      />
    );
  } else if (scope === 'FOLLOWING') {
    empty = (
      <EmptyState
        title="Chưa có thành tích từ người bạn theo dõi"
        body="Theo dõi vài người học giỏi để thành tích của họ hiện ở đây."
        action={<Button variant="secondary" label="Khám phá bảng tin" onPress={() => setScope('ALL')} />}
      />
    );
  } else {
    empty = (
      <EmptyState
        title="Bảng tin chưa có thành tích nào"
        body="Hãy học đều mỗi ngày để đạt huy hiệu, rồi chia sẻ thành tích của bạn lên bảng tin nhé."
        action={<Button label="Xem huy hiệu của tôi" onPress={openAchievements} />}
      />
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, elevation: 10, backgroundColor: colors.canvas }, headerAnimatedStyle]}>
        <View onLayout={onHeaderLayout} style={{ paddingTop: insets.top, backgroundColor: colors.canvas }}>
          <View className="flex-row items-center gap-2 px-4 pb-1 pt-1">
            <Text accessibilityRole="header" weight="black" className="flex-1 text-[28px]">Bảng tin</Text>
            {(manualRefreshing || (feed.isRefetching && !feed.isFetchingNextPage)) ? <ActivityIndicator size="small" color={colors.accent} /> : null}
            {signedIn ? (
              <Pressable onPress={openOwnProfile} disabled={!user.data?.id} accessibilityRole="button" accessibilityLabel="Hồ sơ cộng đồng của tôi" className="h-12 w-12 items-center justify-center rounded-full active:opacity-80">
                <CommunityAvatar uri={ownProfile.data?.avatarUrl} name={ownProfile.data?.displayName ?? user.data?.fullName} size={40} />
              </Pressable>
            ) : null}
          </View>
          {signedIn ? listHeader : null}
        </View>
      </Animated.View>

      <Animated.FlatList<CommunityPost>
        ref={listRef}
        onScroll={onFeedScroll}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        data={signedIn ? posts : []}
        keyExtractor={(post) => post.id}
        renderItem={({ item }) => <PostRow post={item} onOpenProfile={openProfile} onMenu={menu.open} />}
        ListEmptyComponent={empty ?? undefined}
        ListFooterComponent={
          feed.isFetchNextPageError
            ? <View className="items-center gap-2 px-4 py-5"><Text className="text-sm text-muted">Không tải được các thành tích tiếp theo.</Text><Button variant="secondary" label="Thử lại" onPress={() => void feed.fetchNextPage()} /></View>
            : feed.isFetchingNextPage
            ? <ActivityIndicator className="py-6" color={colors.accent} />
            : posts.length > 0 && !feed.hasNextPage
              ? <Text className="py-8 text-center text-xs text-muted">Bạn đã xem hết rồi</Text>
              : undefined
        }
        onEndReached={() => { if (feed.hasNextPage && !feed.isFetching && !feed.isFetchNextPageError) void feed.fetchNextPage(); }}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={9}
        contentContainerStyle={{ paddingTop: headerHeight, paddingBottom: Math.max(insets.bottom, 10) + 100 }}
        refreshControl={<RefreshControl refreshing={feed.isRefetching && !feed.isFetchingNextPage} onRefresh={() => void feed.refetch()} tintColor={colors.accent} />}
      />

      {menu.element}
    </View>
  );
}

function EmptyState({ title, body, action, mood = 'wave' }: { title: string; body: string; action?: React.ReactNode; mood?: OwlMood }) {
  return <SharedEmptyState framed={false} mood={mood} title={title} message={body} action={action} />;
}

function FeedSkeleton() {
  return (
    <View accessibilityLabel="Đang tải bảng tin" accessibilityRole="progressbar">
      {[0, 1, 2].map((row) => (
        <View key={row} className="mx-3 mb-3 rounded-3xl px-4 py-4" style={{ borderWidth: 2, borderBottomWidth: 4, borderColor: colors.line, borderBottomColor: colors.edge, backgroundColor: colors.surface }}>
          <View className="flex-row items-center">
            <Skeleton width={44} height={44} radius={22} />
            <View className="ml-3 flex-1 gap-2"><Skeleton width={140} height={13} /><Skeleton height={12} width="80%" /></View>
            <Skeleton width={48} height={48} radius={24} />
          </View>
          <View className="mt-4 flex-row gap-2"><Skeleton width={70} height={36} radius={18} /><Skeleton width={110} height={36} radius={18} /></View>
        </View>
      ))}
    </View>
  );
}
