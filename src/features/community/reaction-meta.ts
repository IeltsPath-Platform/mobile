import type { CommunityIconName } from './components/community-icon';
import type { ReactionType } from '@/src/features/community/api';

export type ReactionMeta = { type: ReactionType; label: string; icon: CommunityIconName };

/** HEART is the main button; the three cheers sit beside it. Single source of truth for label and icon. */
export const HEART_REACTION: ReactionMeta = { type: 'HEART', label: 'Thích', icon: 'heart' };
export const CHEER_REACTIONS: ReactionMeta[] = [
  { type: 'CONGRATS', label: 'Chúc mừng', icon: 'party' },
  { type: 'CHEER', label: 'Cố lên', icon: 'bolt' },
  { type: 'FIRE', label: 'Đỉnh quá', icon: 'flame' },
];
