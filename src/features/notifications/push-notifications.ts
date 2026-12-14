import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { createRequestId } from '@/src/lib/request-id';

import { notificationDeviceApi } from './api';

/** Premium was granted, or is ending or has ended. */
/** The server names no attempt in this notice, so it can only open the list of placement results. */
export const RESULT_READY = 'assessment.result-ready.v1';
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Where a "result ready" notice opens. A placement test's notice names its attempt (`subjectType` PLACEMENT, `attemptId`;
 * sent once every skill is graded), so it opens that result. A mock exam has no screen in the app, and an older notice
 * names no attempt: both open the placement results list.
 */
export function resultReadyRoute(data: { subjectType?: unknown; attemptId?: unknown } | null | undefined) {
  const attemptId = typeof data?.attemptId === 'string' ? data.attemptId : '';
  if (data?.subjectType === 'PLACEMENT' && UUID.test(attemptId)) {
    return { pathname: '/placement/[attemptId]/result' as const, params: { attemptId, from: 'notification' } };
  }
  return '/placement' as const;
}

export function getNotificationRoute(data: Record<string, unknown> | undefined) {
  if (data?.eventType === 'library.vocabulary-review-due.v1') return '/(tabs)/flashcards' as const;
  // Premium granted, ending or ended: the account screen shows until when, and where to enter a new key.
  if (typeof data?.eventType === 'string' && PREMIUM_NOTICE_EVENTS.has(data.eventType)) return '/(tabs)/account' as const;
  // An examiner finished, or is late with, a review: the learner's teacher reviews list.
  if (data?.eventType === 'assessment.grading-completed.v1' || data?.eventType === 'assessment.grading-overdue.v1') {
    return { pathname: '/practice/history' as const, params: { tab: 'teacher' } };
  }
  if (data?.eventType === RESULT_READY) return resultReadyRoute(data);
  // Everything else, community notices sent from the web app included, opens the inbox.
  return '/(tabs)/notifications' as const;
}
