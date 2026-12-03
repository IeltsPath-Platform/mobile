import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiRequest = vi.fn();
vi.mock('@/src/lib/api-client', () => ({ apiRequest: (...args: unknown[]) => apiRequest(...args), ApiError: class ApiError extends Error { status = 503; } }));

import { communityApi } from '../src/features/community/api';
import { gamificationApi } from '../src/features/progress/gamification-api';

const lastCall = () => apiRequest.mock.calls.at(-1) as [string, { method?: string; body?: unknown; auth?: boolean }];

beforeEach(() => {
  apiRequest.mockReset();
  apiRequest.mockResolvedValue({ content: [], nextCursor: null, hasNext: false, size: 0 });
});

describe('community API requests match the gateway routes', () => {
  it('uses POST to follow and DELETE to undo', async () => {
    await communityApi.follow('u1', false);
    expect(lastCall()).toMatchObject(['/api/community/users/u1/follow', { method: 'POST', auth: true }]);
    await communityApi.follow('u1', true);
    expect(lastCall()).toMatchObject(['/api/community/users/u1/follow', { method: 'DELETE' }]);
  });

  it('blocks with POST, unblocks with DELETE and pages the blocked list', async () => {
    await communityApi.block('u2');
    expect(lastCall()).toMatchObject(['/api/community/blocks/u2', { method: 'POST', auth: true }]);
    await communityApi.unblock('u2');
    expect(lastCall()).toMatchObject(['/api/community/blocks/u2', { method: 'DELETE', auth: true }]);
    await communityApi.blocked(2, 20);
    expect(lastCall()).toMatchObject(['/api/community/blocks?page=2&size=20', { auth: true }]);
  });

  it('reacts with PUT and removes the reaction with DELETE on the typed path', async () => {
    await communityApi.react('p1', 'CONGRATS');
    expect(lastCall()).toMatchObject(['/api/community/posts/p1/reactions/CONGRATS', { method: 'PUT', auth: true }]);
    await communityApi.removeReaction('p1', 'FIRE');
    expect(lastCall()).toMatchObject(['/api/community/posts/p1/reactions/FIRE', { method: 'DELETE', auth: true }]);
  });

  it('requests the feed with a scope and cursor and sends no retired filters', async () => {
    await communityApi.feed('cur', 'FOLLOWING');
    const [path] = lastCall();
    expect(path).toContain('/api/community/posts?');
    const params = new URLSearchParams(path.split('?')[1]);
    expect(params.get('scope')).toBe('FOLLOWING');
    expect(params.get('cursor')).toBe('cur');
    expect(params.get('size')).toBe('10');
    for (const retired of ['pagination', 'category', 'q']) expect(params.has(retired)).toBe(false);
  });

  it('shares an earned badge by posting its code', async () => {
    await communityApi.share('STREAK_30');
    expect(lastCall()).toMatchObject(['/api/community/shares', { method: 'POST', body: { type: 'BADGE', code: 'STREAK_30' }, auth: true }]);
  });

  it('reads the learner badges from the learning service', async () => {
    await gamificationApi.badges();
    expect(lastCall()).toMatchObject(['/api/learning/me/badges', { auth: true }]);
  });

  it('sends notification calls to the documented routes', async () => {
    await communityApi.markRead('n1');
    expect(lastCall()).toMatchObject(['/api/notifications/n1/read', { method: 'PUT' }]);
    await communityApi.markAll();
    expect(lastCall()).toMatchObject(['/api/notifications/read-all', { method: 'PUT' }]);
    await communityApi.updatePreference('POST_COMMENT', false);
    expect(lastCall()).toMatchObject(['/api/notifications/preferences/POST_COMMENT', { method: 'PUT', body: { enabled: false } }]);
    await communityApi.unread();
    expect(lastCall()).toMatchObject(['/api/notifications/unread-count', { auth: true }]);
  });

  it('registers and removes a push device by installation id', async () => {
    await communityApi.registerNotificationDevice('inst-1', { platform: 'ANDROID', token: 'fcm' } as never);
    expect(lastCall()).toMatchObject(['/api/notifications/devices/inst-1', { method: 'PUT', auth: true }]);
    await communityApi.unregisterNotificationDevice('inst-1');
    expect(lastCall()).toMatchObject(['/api/notifications/devices/inst-1', { method: 'DELETE', auth: true }]);
  });

  it('keeps the learning timezone on the learning-service settings route', async () => {
    apiRequest.mockResolvedValue({ timezone: 'Asia/Ho_Chi_Minh' });
    await gamificationApi.updateSettings('Asia/Ho_Chi_Minh');
    expect(lastCall()).toMatchObject(['/api/learning/me/settings', { method: 'PUT', body: { timezone: 'Asia/Ho_Chi_Minh' }, auth: true }]);
  });
});
