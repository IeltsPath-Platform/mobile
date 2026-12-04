import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { onSessionExpired } from '@/src/lib/api-client';
import { AUTH_ENABLED } from '@/src/lib/env';
import { tokenStorage } from '@/src/lib/token-storage';
import * as Notifications from 'expo-notifications';
import { signOutGoogle } from './google';
import { registerCurrentInstallation, unregisterCurrentInstallation } from '@/src/features/notifications/push-notifications';

import { authApi } from './api';
import { adoptSessionOwner, clearUserData, type FeatureDataCleanup } from './clear-user-data';
import { isLearner, NotLearnerError } from './learner-only';
import type { LoginInput, RegisterInput } from './schemas';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  authEnabled: boolean;
  /** True after the server ended the session on its own, so the sign-in screens can say why they appeared. */
  sessionExpired: boolean;
  /** True after a saved session turned out to belong to a staff account, which the app signed out. */
  learnerOnly: boolean;
  signIn: (input: LoginInput) => Promise<void>;
  signInWithGoogle: (idToken: string) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const currentUserQueryKey = ['auth', 'me'] as const;

export function AuthProvider({ children, clearFeatureData }: { children: ReactNode; clearFeatureData?: FeatureDataCleanup }) {
  const queryClient = useQueryClient();
  // Read through a ref: the sign-in and sign-out callbacks are memoised and must use the latest one.
  const featureCleanup = useRef(clearFeatureData);
  useEffect(() => { featureCleanup.current = clearFeatureData; }, [clearFeatureData]);
  const [status, setStatus] = useState<AuthStatus>(AUTH_ENABLED ? 'loading' : 'unauthenticated');

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    let active = true;
    tokenStorage
      .load()
      .catch(() => null)
      .then((tokens) => {
        if (active) setStatus(tokens ? 'authenticated' : 'unauthenticated');
      });
    return () => {
      active = false;
    };
  }, []);

  const [sessionExpired, setSessionExpired] = useState(false);
  // Requests still in flight after a deliberate sign-out also report a missing session; those are not an expiry.
  const signedIn = useRef(false);
  useEffect(() => { signedIn.current = status === 'authenticated'; }, [status]);

  useEffect(() => {
    if (!AUTH_ENABLED) return;
    onSessionExpired(() => {
      if (signedIn.current) {
        signedIn.current = false;
        setSessionExpired(true);
        // No access token is left to unregister the device, so drop the push token itself.
        void Notifications.unregisterForNotificationsAsync().catch(() => undefined);
        void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
        void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      }
      void queryClient.cancelQueries();
      queryClient.clear();
      setStatus('unauthenticated');
    });
    return () => onSessionExpired(null);
  }, [queryClient]);

  useEffect(() => {
    if (!AUTH_ENABLED || status !== 'authenticated') return;
    // Permission and native token registration are best effort; inbox notifications remain available without push.
    void registerCurrentInstallation().catch(() => undefined);
    // Expo Go on Android throws here (remote push was removed from it); push is optional, so run without it.
    let tokenSubscription: ReturnType<typeof Notifications.addPushTokenListener> | null = null;
    try {
      tokenSubscription = Notifications.addPushTokenListener((token) => {
        void registerCurrentInstallation(token.data).catch(() => undefined);
      });
    } catch {
      tokenSubscription = null;
    }
    return () => tokenSubscription?.remove();
  }, [status]);

  const [learnerOnly, setLearnerOnly] = useState(false);

  const startSession = useCallback(
    async (tokens: { accessToken: string; refreshToken: string }) => {
      await tokenStorage.save({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
      // Checked before the device is handed over, so a staff sign-in does not wipe the drafts of the learner who uses
      // this phone. When the profile cannot be read the learner is let in: the server still checks every request.
      const me = await authApi.me().catch(() => null);
      if (me && !isLearner(me)) {
        await authApi.logout(tokens.refreshToken).catch(() => undefined);
        await tokenStorage.clear();
        void signOutGoogle();
        throw new NotLearnerError();
      }
      // Work left on the device by another account (drafts, recordings) must not reach this learner.
      await adoptSessionOwner(tokens.accessToken, featureCleanup.current);
      void queryClient.cancelQueries();
      queryClient.clear();
      if (me) queryClient.setQueryData(currentUserQueryKey, me);
      setSessionExpired(false);
      setLearnerOnly(false);
      setStatus('authenticated');
    },
    [queryClient],
  );

  const signIn = useCallback(
    async ({ email, password }: LoginInput) => {
      if (!AUTH_ENABLED) return;
      await startSession(await authApi.login({ email: email.trim(), password }));
    },
    [startSession],
  );

  const signInWithGoogle = useCallback(
    async (idToken: string) => {
      if (!AUTH_ENABLED) return;
      await startSession(await authApi.google(idToken));
    },
    [startSession],
  );

  const signUp = useCallback(
    async ({ fullName, email, phoneNumber, password }: RegisterInput) => {
      if (!AUTH_ENABLED) return;
      await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phoneNumber: phoneNumber.trim() || undefined,
      });
      try {
        await signIn({ email, password });
      } catch {
        // The account exists now; a retried registration would only hit "email already used".
        throw new Error('Tạo tài khoản thành công nhưng chưa đăng nhập được. Hãy đăng nhập bằng email vừa đăng ký.');
      }
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    if (!AUTH_ENABLED) return;
    signedIn.current = false;
    const tokens = await tokenStorage.load().catch(() => null);
    // Best effort and capped: the device binding needs the access token, so this runs before the
    // local session is cleared, but an unreachable server must not hold the user on this screen.
    // One after the other: a logout that lands first would revoke the token the unregister call needs.
    const serverCleanup = unregisterCurrentInstallation()
      .catch(() => undefined)
      .then(() => (tokens ? authApi.logout(tokens.refreshToken) : undefined))
      .catch(() => undefined);
    await Promise.race([serverCleanup, new Promise((resolve) => setTimeout(resolve, 3_000))]);
    await tokenStorage.clear();
    // Signing out hands the phone over: the learner's drafts, answers and recordings go with the session.
    await clearUserData(featureCleanup.current);
    void signOutGoogle();
    void Notifications.dismissAllNotificationsAsync().catch(() => undefined);
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    void queryClient.cancelQueries();
    queryClient.clear();
    setSessionExpired(false);
    setStatus('unauthenticated');
  }, [queryClient]);

  // A session saved before this check (or a role removed since) is ended the first time the profile is read.
  useEffect(() => {
    if (!AUTH_ENABLED || status !== 'authenticated') return;
    let active = true;
    void queryClient.fetchQuery({ queryKey: currentUserQueryKey, queryFn: authApi.me, staleTime: 5 * 60_000 })
      .then((me) => {
        if (!active || isLearner(me)) return;
        void signOut().then(() => setLearnerOnly(true));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [status, queryClient, signOut]);

  const value = useMemo(
    () => ({ status, authEnabled: AUTH_ENABLED, sessionExpired, learnerOnly, signIn, signInWithGoogle, signUp, signOut }),
    [status, sessionExpired, learnerOnly, signIn, signInWithGoogle, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export function useCurrentUser() {
  const { status, authEnabled } = useAuth();
  return useQuery({
    queryKey: currentUserQueryKey,
    queryFn: authApi.me,
    enabled: authEnabled && status === 'authenticated',
    staleTime: 5 * 60_000,
  });
}
