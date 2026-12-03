import { apiRequest } from '@/src/lib/api-client';

export type ReactionType = 'HEART' | 'CONGRATS' | 'CHEER' | 'FIRE';
export type PublicProfile = { id: string; displayName: string; avatarUrl?: string | null; bio?: string | null; targetBand?: number | null };
/** What a card celebrates, copied from Learning. Clients draw the card from `code` and `value`. */
export type ShareInfo = { type: string; code: string; value: number | null; achievedAt: string };
export type CommunityPost = {
  id: string; authorId: string; kind: 'TEMPLATE' | 'FREE'; title: string | null; body: string;
  createdAt: string; share?: ShareInfo | null; author?: PublicProfile | null;
  /** Up to three of the latest people who reacted, newest first. */
  recentReactors?: PublicProfile[];
  reactionCounts: Record<string, number>; myReaction?: string | null;
  followingAuthor: boolean;
};
export type CursorPage<T> = { content: T[]; nextCursor: string | null; hasNext: boolean; size: number };
export type OffsetPage<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number; last: boolean };
export type Notification = { id: string; actorId: string; actor?: PublicProfile | null; eventType: string; postId?: string | null; commentId?: string | null; createdAt: string; readAt?: string | null };
/** Whether learning emails (essay graded, result ready, examiner queue) are sent; security and billing emails always are. */
export type MailPreferences = { learning: boolean };
export type NotificationPreference = { eventType: string; enabled: boolean };
export type NotificationDeviceRegistration = {
  provider: 'FCM';
  platform: 'ANDROID';
  token: string;
  appVersion: string;
};

const query = (values: Record<string, string | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, value); });
  return params.toString();
};
const page = <T,>(value: unknown): CursorPage<T> => {
  if (Array.isArray(value)) return { content: value as T[], nextCursor: null, hasNext: false, size: value.length };
  const result = (value ?? {}) as Partial<CursorPage<T>>;
  return { content: Array.isArray(result.content) ? result.content : [], nextCursor: result.nextCursor ?? null, hasNext: Boolean(result.hasNext), size: result.size ?? result.content?.length ?? 0 };
};
export function notificationHasNext(items: unknown[], size: number) { return items.length === size; }
const profilePage = async (path: string) => page<PublicProfile>(await apiRequest(path, { auth: true }));

export const communityApi = {
  feed: async (cursor?: string, scope: 'ALL' | 'FOLLOWING' = 'ALL') => page<CommunityPost>(await apiRequest(`/api/community/posts?${query({ scope, size: '10', cursor })}`, { auth: true })),
  post: (id: string) => apiRequest<CommunityPost>(`/api/community/posts/${id}`, { auth: true }),
  userPosts: async (id: string, cursor?: string) => page<CommunityPost>(await apiRequest(`/api/community/users/${id}/posts?${query({ size: '10', cursor })}`, { auth: true })),
  /** 201 for a new card, 200 with the existing card when the learner already shared this achievement. */
  share: (code: string) => apiRequest<CommunityPost>('/api/community/shares', { method: 'POST', body: { type: 'BADGE', code }, auth: true }),
  react: (id: string, type: ReactionType) => apiRequest<void>(`/api/community/posts/${id}/reactions/${type}`, { method: 'PUT', auth: true }),
  removeReaction: (id: string, type: ReactionType) => apiRequest<void>(`/api/community/posts/${id}/reactions/${type}`, { method: 'DELETE', auth: true }),
  /** Blocking hides both people from each other and removes follows both ways; repeating it is harmless. */
  block: (id: string) => apiRequest<void>(`/api/community/blocks/${id}`, { method: 'POST', auth: true }),
  unblock: (id: string) => apiRequest<void>(`/api/community/blocks/${id}`, { method: 'DELETE', auth: true }),
  blocked: (page = 0, size = 20) => apiRequest<Omit<OffsetPage<PublicProfile>, 'last'>>(`/api/community/blocks?${query({ page: String(page), size: String(size) })}`, { auth: true }),
  follow: (id: string, active: boolean) => apiRequest<void>(`/api/community/users/${id}/follow`, { method: active ? 'DELETE' : 'POST', auth: true }),
  relationship: (id: string) => apiRequest<{ following: boolean; followerCount: number; followingCount: number }>(`/api/community/users/${id}/relationship`, { auth: true }),
  followers: (id: string, cursor?: string) => profilePage(`/api/community/users/${id}/followers?${query({ size: '10', cursor })}`),
  following: (id: string, cursor?: string) => profilePage(`/api/community/users/${id}/following?${query({ size: '10', cursor })}`),
  profile: (id: string) => apiRequest<PublicProfile>(`/api/users/${id}/public-profile`, { auth: true }),
  notifications: async (pageNumber = 0, size = 20) => apiRequest<Notification[]>(`/api/notifications?page=${pageNumber}&size=${size}`, { auth: true }),
  unread: () => apiRequest<{ count: number }>('/api/notifications/unread-count', { auth: true }),
  markRead: (id: string) => apiRequest<void>(`/api/notifications/${id}/read`, { method: 'PUT', auth: true }),
  markAll: () => apiRequest<void>('/api/notifications/read-all', { method: 'PUT', auth: true }),
  deleteNotification: (id: string) => apiRequest<void>(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  deleteReadNotifications: () => apiRequest<{ count: number }>('/api/notifications/read', { method: 'DELETE', auth: true }),
  preferences: () => apiRequest<NotificationPreference[]>('/api/notifications/preferences', { auth: true }),
  mailPreferences: () => apiRequest<MailPreferences>('/api/notifications/mail-preferences', { auth: true }),
  updateMailPreferences: (learning: boolean) => apiRequest<MailPreferences>('/api/notifications/mail-preferences', { method: 'PUT', body: { learning }, auth: true }),
  updatePreference: (eventType: string, enabled: boolean) => apiRequest<NotificationPreference>(`/api/notifications/preferences/${encodeURIComponent(eventType)}`, { method: 'PUT', body: { enabled }, auth: true }),
  registerNotificationDevice: (installationId: string, body: NotificationDeviceRegistration) =>
    apiRequest<void>(`/api/notifications/devices/${installationId}`, { method: 'PUT', body, auth: true }),
  unregisterNotificationDevice: (installationId: string) =>
    apiRequest<void>(`/api/notifications/devices/${installationId}`, { method: 'DELETE', auth: true }),
};
