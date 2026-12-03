import { apiRequest } from '@/src/lib/api-client';

export type GamificationSettings = { timezone: string };
/** A learning badge; `awarded` ones can be shared to the community feed. */
export type LearningBadge = { code: string; name: string; description: string; rewardPoints: number; awarded: boolean; awardedAt: string | null; progress: { current: number; target: number } | null };

export const gamificationApi = {
  badges: () => apiRequest<LearningBadge[]>('/api/learning/me/badges', { auth: true }),
  settings: () => apiRequest<GamificationSettings>('/api/learning/me/settings', { auth: true }),
  updateSettings: (timezone: string) => apiRequest<GamificationSettings>('/api/learning/me/settings', {
    method: 'PUT',
    body: { timezone },
    auth: true,
  }),
};
