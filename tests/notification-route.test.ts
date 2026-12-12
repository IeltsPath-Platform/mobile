import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-constants', () => ({ default: { expoConfig: { version: 'test' } } }));
vi.mock('expo-notifications', () => ({ AndroidImportance: { DEFAULT: 3 } }));
vi.mock('expo-secure-store', () => ({ getItemAsync: vi.fn(), setItemAsync: vi.fn() }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('@/src/features/notifications/api', () => ({ notificationDeviceApi: {} }));

import { getNotificationRoute } from '@/src/features/notifications/push-notifications';

describe('getNotificationRoute', () => {
  it('opens the account screen for Premium granted and for Premium ending', () => {
    expect(getNotificationRoute({ eventType: 'access.subscription-granted.v1' })).toBe('/(tabs)/account');
    expect(getNotificationRoute({ eventType: 'access.subscription-expiry-notice.v1' })).toBe('/(tabs)/account');
  });

  it('opens the placement results for a result that is ready', () => {
    expect(getNotificationRoute({ eventType: 'assessment.result-ready.v1' })).toBe('/placement');
  });

  it('keeps the other notices where they were', () => {
    expect(getNotificationRoute({ eventType: 'library.vocabulary-review-due.v1' })).toBe('/(tabs)/flashcards');
    expect(getNotificationRoute({ eventType: 'assessment.grading-completed.v1' })).toEqual({ pathname: '/practice/history', params: { tab: 'teacher' } });
    expect(getNotificationRoute(undefined)).toBe('/(tabs)/notifications');
  });
});
