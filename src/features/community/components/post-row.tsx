import { useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/src/components/ui/text';
import { useCurrentUser } from '@/src/features/auth/auth-provider';
import { colors } from '@/src/theme';
import { CommunityIcon } from './community-icon';

import type { CommunityPost, PublicProfile, ReactionType } from '../api';
import { reactorsLine, timeAgo, totalReactions } from '../format';
import { reactToPost, sharePost } from '../post-actions';
import { describeShare } from '../share-cards';
import { CommunityAvatar } from './community-image';
import { CommunityReactionControl } from './community-reaction-control';
import { HeartBurst } from './heart-burst';

type PostRowProps = {
  post: CommunityPost;
  /** Used when the API omits `author` (e.g. a profile's own card list). */
  authorOverride?: PublicProfile | null;
  onOpenProfile: (userId: string) => void;
  onMenu: (post: CommunityPost) => void;
};

/** Share card: who, how long ago, the achievement sentence with its picture, who liked it, and the reaction buttons. */
export const PostRow = memo(function PostRow({ post, authorOverride, onOpenProfile, onMenu }: PostRowProps) {
  const qc = useQueryClient();
  const viewerId = useCurrentUser().data?.id;
  const author = post.author ?? authorOverride;
  const name = author?.displayName ?? 'Học viên IELTSPath';
  const card = describeShare(post.share);
  const myReaction = post.myReaction as ReactionType | null | undefined;
  const reactors = post.recentReactors?.slice(0, 3) ?? [];
  const likedBy = reactorsLine(reactors, totalReactions(post.reactionCounts));
  const [burst, setBurst] = useState(0);

  const react = (type: ReactionType) => {
    if (type === 'HEART' && myReaction !== 'HEART') setBurst((value) => value + 1);
    void reactToPost(qc, post, type);
  };

  return (
    <View
      className="mx-3 mb-3 rounded-3xl pb-2 pt-3"
      style={{ borderWidth: 2, borderBottomWidth: 4, borderColor: colors.line, borderBottomColor: colors.edge, backgroundColor: colors.surface }}
      accessibilityLabel={`${name}. ${card.sentence}`}>
      <View className="flex-row items-center px-4">
        <Pressable onPress={() => onOpenProfile(post.authorId)} accessibilityRole="button" accessibilityLabel={`Hồ sơ ${name}`} hitSlop={4}>
          <CommunityAvatar uri={author?.avatarUrl} name={author?.displayName} size={44} />
        </Pressable>
        <View className="ml-3 flex-1">
          <View className="flex-row items-center">
            <Pressable onPress={() => onOpenProfile(post.authorId)} className="shrink" hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="button" accessibilityLabel={`Hồ sơ ${name}`}>
              <Text weight="bold" numberOfLines={1} className="text-[15px]">{name}</Text>
            </Pressable>
            <Text className="ml-1.5 text-[13px] text-muted">{timeAgo(post.createdAt)}</Text>
          </View>
          <Text weight="semibold" className="mt-0.5 text-[16px] leading-[22px]">{card.sentence}</Text>
        </View>
        <View className="ml-3 min-w-16 items-center">
          <CommunityIcon name={card.icon} size={44} />
          {card.bigNumber ? <Text weight="black" className="text-[22px] leading-[26px]" style={{ color: colors.accentDeep }}>{card.bigNumber}</Text> : null}
        </View>
        {post.authorId !== viewerId ? (
          <Pressable onPress={() => onMenu(post)} className="h-11 w-8 items-center justify-center rounded-full active:bg-tint" accessibilityRole="button" accessibilityLabel="Tùy chọn">
            <MoreHorizontal size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      {likedBy ? (
        <View className="mt-2 flex-row items-center px-4">
          <View className="flex-row">
            {reactors.map((reactor, index) => (
              <View key={reactor.id} className="rounded-full" style={{ marginLeft: index === 0 ? 0 : -8, borderWidth: 2, borderColor: colors.surface }}>
                <CommunityAvatar uri={reactor.avatarUrl} name={reactor.displayName} size={22} />
              </View>
            ))}
          </View>
          <Text className="ml-2 flex-1 text-[13px] text-muted" numberOfLines={1}>{likedBy}</Text>
        </View>
      ) : null}

      <View className="mt-1 px-2">
        <CommunityReactionControl counts={post.reactionCounts ?? {}} selected={myReaction} onSelect={react} onShare={() => void sharePost(post)} />
      </View>
      <HeartBurst burst={burst} />
    </View>
  );
});
