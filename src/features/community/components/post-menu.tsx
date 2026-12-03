import { useQueryClient } from '@tanstack/react-query';
import { Ban, UserCheck, UserPlus } from 'lucide-react-native';
import { useCallback, useState } from 'react';

import { ActionSheet, type ActionSheetItem } from '@/src/components/ui/action-sheet';

import type { CommunityPost } from '../api';
import { blockUser, toggleFollowAuthor } from '../post-actions';

/**
 * "More" menu for a card (feed, profile, detail): follow or unfollow the author, or block them.
 * Returns `open(post)` plus the sheet to render once at the screen root. A learner's own card has no entries.
 */
export function usePostMenu(currentUserId?: string, onBlocked?: () => void) {
  const qc = useQueryClient();
  const [menuPost, setMenuPost] = useState<CommunityPost | null>(null);

  const open = useCallback((post: CommunityPost) => { if (post.authorId !== currentUserId) setMenuPost(post); }, [currentUserId]);
  const closeMenu = useCallback(() => setMenuPost(null), []);

  const items: ActionSheetItem[] = [];
  if (menuPost) {
    const post = menuPost;
    items.push(
      {
        label: post.followingAuthor ? 'Bỏ theo dõi' : `Theo dõi ${post.author?.displayName ?? 'tác giả'}`,
        icon: post.followingAuthor ? UserCheck : UserPlus,
        onPress: () => void toggleFollowAuthor(qc, post),
      },
      {
        label: `Chặn ${post.author?.displayName ?? 'tác giả'}`,
        icon: Ban,
        destructive: true,
        // Wait for the sheet to close: the confirmation is a second modal.
        onPress: () => { setTimeout(() => void blockUser(qc, post.authorId, post.author?.displayName ?? 'người dùng này').then((blocked) => { if (blocked) onBlocked?.(); }), 280); },
      },
    );
  }

  const element = <ActionSheet visible={Boolean(menuPost)} title="Tùy chọn" items={items} onClose={closeMenu} />;

  return { open, element };
}
