import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { COMMUNITY_ENABLED } from '@/src/lib/features';
import { createRequestId } from '@/src/lib/request-id';

import { notificationDeviceApi } from './api';

/** Premium was granted, or is ending or has ended. */
export const PREMIUM_NOTICE_EVENTS = new Set(['access.subscription-granted.v1', 'access.subscription-expiry-notice.v1']);

const INSTALLATION_ID_KEY = 'ieltspath.notificationInstallationId';
const ANDROID_CHANNEL_ID = 'default';
const registrationsInFlight = new Map<string, Promise<boolean>>();

async function getInstallationId() {
  const existing = await SecureStore.getItemAsync(INSTALLATION_ID_KEY);
  if (existing) return existing;
  // A device binding key, not a credential: keep it stable across account changes.
  const installationId = createRequestId();
  await SecureStore.setItemAsync(INSTALLATION_ID_KEY, installationId, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
  return installationId;
}

async function ensureNotificationPermission() {
  if (Platform.OS !== 'android') return false;

  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Thông báo IELTSPath',
    importance: AndroidImportance.DEFAULT,
  });

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  return permission.granted;
}

export async function registerCurrentInstallation(token?: string) {
  if (Platform.OS !== 'android') return false;
  // Remote push is unavailable in Expo Go on Android; prompt only in a native app build.
  if (Constants.appOwnership === 'expo') return false;
  if (!token && !(await ensureNotificationPermission())) return false;

  const nativeToken = token ?? (await Notifications.getDevicePushTokenAsync()).data;
  if (!nativeToken) return false;

  const existingRegistration = registrationsInFlight.get(nativeToken);
  if (existingRegistration) return existingRegistration;

  const registration = (async () => {
    const installationId = await getInstallationId();
    await notificationDeviceApi.register(installationId, {
      provider: 'FCM',
      platform: 'ANDROID',
      token: nativeToken,
      appVersion: Constants.expoConfig?.version ?? 'unknown',
    });
    return true;
  })();
  registrationsInFlight.set(nativeToken, registration);
  try {
    return await registration;
  } finally {
    registrationsInFlight.delete(nativeToken);
  }
}

export async function unregisterCurrentInstallation() {
  if (Platform.OS !== 'android') return;
  const installationId = await SecureStore.getItemAsync(INSTALLATION_ID_KEY);
  if (installationId) await notificationDeviceApi.unregister(installationId);
}

export function getNotificationRoute(data: Record<string, unknown> | undefined) {
  if (data?.eventType === 'library.vocabulary-review-due.v1') return '/(tabs)/flashcards' as const;
  // Premium granted, ending or ended: the account screen shows until when, and where to enter a new key.
  if (typeof data?.eventType === 'string' && PREMIUM_NOTICE_EVENTS.has(data.eventType)) return '/(tabs)/account' as const;
  // An examiner finished, or is late with, a review: the learner's teacher reviews list.
  if (data?.eventType === 'assessment.grading-completed.v1' || data?.eventType === 'assessment.grading-overdue.v1') {
    return { pathname: '/practice/history' as const, params: { tab: 'teacher' } };
  }
  // Community is hidden: its notices open the inbox, not a post or a profile.
  if (!COMMUNITY_ENABLED) return '/(tabs)/notifications' as const;
  const postId = typeof data?.postId === 'string' ? data.postId : undefined;
  if (postId) {
    const commentId = typeof data?.commentId === 'string' ? data.commentId : '';
    return { pathname: '/community/[postId]' as const, params: { postId, commentId } };
  }
  const actorId = typeof data?.actorId === 'string' ? data.actorId : undefined;
  if (data?.eventType === 'community.user-followed.v1' && actorId) {
    return { pathname: '/community/users/[userId]' as const, params: { userId: actorId } };
  }
  return '/community/notifications' as const;
}
