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
