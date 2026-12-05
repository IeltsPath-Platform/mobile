import { apiRequest } from '@/src/lib/api-client';

/** This phone's push registration: one per installation, owned by the signed-in account. */
export type NotificationDeviceRegistration = {
  provider: 'FCM';
  platform: 'ANDROID';
  token: string;
  appVersion: string;
};

export const notificationDeviceApi = {
  register: (installationId: string, body: NotificationDeviceRegistration) =>
    apiRequest<void>(`/api/notifications/devices/${installationId}`, { method: 'PUT', body, auth: true }),
  unregister: (installationId: string) =>
    apiRequest<void>(`/api/notifications/devices/${installationId}`, { method: 'DELETE', auth: true }),
};

/** `title`, `body` and `data` are set only on notices that carry their own text, e.g. the answer to a report of an AI result. */
export type Notification = {
  id: string; actorId: string; actor?: { displayName?: string | null } | null; eventType: string;
  postId?: string | null; commentId?: string | null; gradingJobId?: string | null; createdAt: string; readAt?: string | null;
  title?: string | null; body?: string | null;
  data?: { reportId?: string | null; subjectType?: string | null; subjectId?: string | null; attemptId?: string | null } | null;
};
/** Whether learning emails (essay graded, result ready, examiner queue) are sent; security and billing emails always are. */
export type MailPreferences = { learning: boolean };
export type NotificationPreference = { eventType: string; enabled: boolean };

export const notificationKeys = {
  list: ['notifications', 'list'] as const,
  unread: ['notifications', 'unread'] as const,
  preferences: ['notifications', 'preferences'] as const,
  mailPreferences: ['notifications', 'mail-preferences'] as const,
};

/** The server pages with page/size and says nothing about the end: a full page means there may be more. */
export function notificationHasNext(items: unknown[], size: number) { return items.length === size; }

export const notificationsApi = {
  list: (pageNumber = 0, size = 20) => apiRequest<Notification[]>(`/api/notifications?page=${pageNumber}&size=${size}`, { auth: true }),
  unread: () => apiRequest<{ count: number }>('/api/notifications/unread-count', { auth: true }),
  markRead: (id: string) => apiRequest<void>(`/api/notifications/${id}/read`, { method: 'PUT', auth: true }),
  markAll: () => apiRequest<void>('/api/notifications/read-all', { method: 'PUT', auth: true }),
  delete: (id: string) => apiRequest<void>(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE', auth: true }),
  deleteRead: () => apiRequest<{ count: number }>('/api/notifications/read', { method: 'DELETE', auth: true }),
  preferences: () => apiRequest<NotificationPreference[]>('/api/notifications/preferences', { auth: true }),
  updatePreference: (eventType: string, enabled: boolean) => apiRequest<NotificationPreference>(`/api/notifications/preferences/${encodeURIComponent(eventType)}`, { method: 'PUT', body: { enabled }, auth: true }),
  mailPreferences: () => apiRequest<MailPreferences>('/api/notifications/mail-preferences', { auth: true }),
  updateMailPreferences: (learning: boolean) => apiRequest<MailPreferences>('/api/notifications/mail-preferences', { method: 'PUT', body: { learning }, auth: true }),
};
