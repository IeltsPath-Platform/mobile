import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';

import { BackHeader } from '@/src/components/navigation/back-header';
import { Button } from '@/src/components/ui/button';
import { Text } from '@/src/components/ui/text';
import { useCurrentUser } from '@/src/features/auth/auth-provider';
import { communityApi } from '@/src/features/community/api';
import { usePostMenu } from '@/src/features/community/components/post-menu';
import { PostRow } from '@/src/features/community/components/post-row';
import { safeErrorMessage } from '@/src/lib/error-message';
import { colors } from '@/src/theme';

/** One share card, opened from a notification. */
export default function PostDetailScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const user = useCurrentUser();
  const post = useQuery({ queryKey: ['community', 'detail', postId], queryFn: () => communityApi.post(postId), enabled: Boolean(postId) });
  const menu = usePostMenu(user.data?.id, () => router.replace('/(tabs)/community' as never));

  return (
    <View className="flex-1 bg-canvas">
      <BackHeader title="Thành tích" fallbackHref="/(tabs)/community" />
      {post.isPending ? (
        <View className="flex-1 items-center justify-center"><ActivityIndicator color={colors.accent} /></View>
      ) : post.data ? (
        <ScrollView contentContainerClassName="pt-4 pb-10">
          <PostRow post={post.data} onOpenProfile={(id) => router.push(`/community/users/${id}` as never)} onMenu={menu.open} />
        </ScrollView>
      ) : (
        <View className="px-5 pt-8">
          <Text weight="bold">Không mở được thành tích này.</Text>
          <Text className="mt-1 text-sm text-muted">{safeErrorMessage(post.error, 'Thành tích có thể đã bị gỡ hoặc bạn không còn xem được.')}</Text>
          <View className="mt-4"><Button label="Thử lại" onPress={() => void post.refetch()} /></View>
        </View>
      )}
      {menu.element}
    </View>
  );
}
