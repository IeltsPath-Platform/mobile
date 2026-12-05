import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiRequest = vi.fn();
vi.mock('@/src/lib/api-client', () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args), ApiError: class ApiError extends Error { status = 503; } }));

import { notificationsApi } from '../src/features/notifications/api';
import { isReadNotification, removeNotifications } from '../src/features/notifications/notification-cache';

const row = (id: string, readAt: string | null = null) => ({ id, readAt });

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue(undefined);
});

describe('notification deletion', () => {
  it('deletes one notification and all read notifications on the backend routes', async () => {
    await notificationsApi.delete('n 1');
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/n%201', { method: 'DELETE', auth: true });
    await notificationsApi.deleteRead();
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/read', { method: 'DELETE', auth: true });
  });

  it('reads and marks notices on the backend routes', async () => {
    await notificationsApi.list(2, 20);
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications?page=2&size=20', { auth: true });
    await notificationsApi.unread();
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/unread-count', { auth: true });
    await notificationsApi.markRead('n1');
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/n1/read', { method: 'PUT', auth: true });
    await notificationsApi.markAll();
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/read-all', { method: 'PUT', auth: true });
    await notificationsApi.updatePreference('assessment.result-ready.v1', false);
    expect(apiRequest).toHaveBeenLastCalledWith('/api/notifications/preferences/assessment.result-ready.v1', { method: 'PUT', body: { enabled: false }, auth: true });
  });

  it('removes matching rows from every page and keeps the page structure', () => {
    const data = { pages: [[row('a'), row('b', 'x')], [row('c', 'y'), row('d')]], pageParams: [0, 1] };
    const result = removeNotifications(data, isReadNotification)!;
    expect(result.pages.map((page) => page.map((item) => item.id))).toEqual([['a'], ['d']]);
    expect(result.pageParams).toEqual([0, 1]);
    expect(removeNotifications(data, (item) => item.id === 'a')!.pages[0].map((item) => item.id)).toEqual(['b']);
    expect(removeNotifications(undefined, isReadNotification)).toBeUndefined();
  });
});
