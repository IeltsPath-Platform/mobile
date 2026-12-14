import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { GOOGLE_WEB_CLIENT_ID } from '@/src/lib/env';

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

let googleModule: GoogleSigninModule | null | undefined;

/**
 * The library has a native module that Expo Go (and builds made before it was added) do not ship,
 * so importing it at the top of the file would crash the whole app on launch. Check the binary for
 * the module first (requiring the JS would raise a red-box invariant) and treat absence as "unavailable".
 */
export function loadGoogleSignin(): GoogleSigninModule | null {
  if (googleModule !== undefined) return googleModule;
  if (!TurboModuleRegistry.get('RNGoogleSignin') && !NativeModules.RNGoogleSignin) {
    googleModule = null;
    return googleModule;
  }
  try {
    // Loaded on demand, only after the native module was found: importing it at the top would crash builds without it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    googleModule = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  } catch {
    googleModule = null;
  }
  return googleModule;
}

let configured = false;

export function configureGoogle(google: GoogleSigninModule) {
  if (configured || !GOOGLE_WEB_CLIENT_ID) return;
  google.GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
  configured = true;
}

/**
 * Runs when the learner leaves the app. It revokes rather than only signing out: once signed out there is no account
 * left to revoke at the next sign-in, and Play services would hand back the token it already minted. It configures
 * first because the app may have been restarted since the learner signed in.
 */
export async function signOutGoogle() {
  if (Platform.OS === 'web') return;
  const google = loadGoogleSignin();
  if (!google || !GOOGLE_WEB_CLIENT_ID) return;
  configureGoogle(google);
  await forgetGoogleGrant(google);
}

/**
 * Forgets the app's Google grant so the next sign-in has Google mint a new ID token. Signing out alone is not enough:
 * Play services can still hand back a token minted earlier, and the server refuses one older than a few minutes.
 * Revoking fails when no account is signed in, which is fine.
 */
export async function forgetGoogleGrant(google: GoogleSigninModule) {
  await google.GoogleSignin.revokeAccess().catch(() => undefined);
  await google.GoogleSignin.signOut().catch(() => undefined);
}

/** Whether this build can ask Google for a token at all. */
export function googleAvailable() {
  return Platform.OS !== 'web' && Boolean(GOOGLE_WEB_CLIENT_ID) && loadGoogleSignin() !== null;
}

/**
 * Asks the learner to pick their Google account again and returns a fresh ID token, which the server accepts as proof
 * for a sensitive action. Null when they closed the chooser.
 */
export async function requestFreshGoogleIdToken(): Promise<string | null> {
  const google = loadGoogleSignin();
  if (!google) throw new Error('Bản ứng dụng này chưa hỗ trợ đăng nhập Google.');
  configureGoogle(google);
  try {
    await google.GoogleSignin.hasPlayServices();
    await forgetGoogleGrant(google);
    const response = await google.GoogleSignin.signIn();
    if (!google.isSuccessResponse(response)) return null;
    if (!response.data.idToken) throw new Error('Google không trả về mã xác thực. Vui lòng thử lại.');
    return response.data.idToken;
  } catch (cause) {
    if (google.isErrorWithCode(cause)) {
      const { statusCodes } = google;
      if (cause.code === statusCodes.SIGN_IN_CANCELLED || cause.code === statusCodes.IN_PROGRESS) return null;
      throw new Error('Không xác thực được bằng Google. Vui lòng thử lại.');
    }
    throw cause;
  }
}
