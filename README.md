# IELTSPath Mobile

An IELTS practice app for phones, built with React Native (Expo SDK 58, Expo Router). The backend and the web app live in sibling folders (`backend`, `frontend`).

> **Two ways to open the app:**
> - **Development build (recommended):** install the IELTSPath APK provided with the source. It has every feature, including Google sign-in and push notifications.
> - **Expo Go:** no APK needed, but no Google sign-in and no push notifications. See [Run with Expo Go](#run-with-expo-go-no-google-sign-in).

## Requirements

- Node.js 20 or later, Docker Desktop.
- An Android phone with the provided IELTSPath APK (package `com.doan.ieltsmobile`) or Expo Go. The app was tested on Android with the development build; on iOS use Expo Go or build it yourself on macOS/EAS.
- The phone and the computer on the same Wi-Fi network, or connected through adb (see below).

## Run the app (development build)

1. **Start the backend** (details and environment variables in `backend/docs/local-development.md`):

   ```powershell
   cd backend
   docker compose up -d --build
   ```

   Wait until the services are `healthy`.

2. **Install the app** on the phone: open the provided APK and allow the installation.

3. **Start Metro** from the mobile folder:

   ```powershell
   cd mobile
   npm ci
   npm start
   ```

   `npm ci` creates `.env` from `.env.example` when it is missing. `npm start` checks the backend, picks the computer's LAN address, opens a bridge to the API Gateway (port 8080) and then starts Metro (port 8081).

4. **Open the IELTSPath app** on the phone. The first screen lists the Metro servers running on the same Wi-Fi; tap one to load the app. If none is listed, enter `http://<computer-IP>:8081` manually. You can also scan the QR code in the terminal with the phone camera and choose to open it with IELTSPath, depending on whether the camera app opens the link directly.

`npm run backend:check` only inspects the gateway and the Docker container status; it does not restart anything.

## Run with Expo Go (no Google sign-in)

Use this when you do not want to install the APK. The backend and `npm ci` steps are the same as above; only the Metro command and the app used to open it differ:

1. Install **Expo Go** from Google Play (or the App Store on iPhone). Expo Go must support **SDK 58**; if the store version does not match, download the right one from https://expo.dev/go.
2. Start Metro in Expo Go mode:

   ```powershell
   cd mobile
   npm start -- --go
   ```

   If `npm start` is already running, press `s` in the terminal to switch to Expo Go.
3. Open Expo Go and scan the QR code in the terminal (phone on the same Wi-Fi as the computer).

Differences from the development build:

- **No Google sign-in button**: the app hides it because Expo Go does not include the Google Sign-In native module. Email sign-in and sign-up work normally; the demo accounts in `backend/docs/local-development.md` all sign in with email.
- **No push notifications** (Expo Go on Android does not support them since SDK 53). The notification list in the Notifications tab still works.
- Every other feature (the four skills, Speaking recording, Flashcards, Wordly, Rocket, Profile) works as in the development build.

## Connect through adb (USB or wireless debugging)

When the phone is on a different network from the computer, or the Wi-Fi blocks traffic between devices, forward the ports through adb and open the app with `http://localhost:8081`:

```powershell
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8080 tcp:8080
```

**Common problem:** the app shows "Application Error" or a blank screen right after opening. This usually happens when adb reconnects (especially with wireless debugging) and loses the port forwarding, while the app still remembers `localhost:8081`. Run the two commands again, force-stop the app (`adb shell am force-stop com.doan.ieltsmobile`) and open it again.

## API settings (`.env`)

On the same Wi-Fi you normally do not need to change anything.

- `EXPO_PUBLIC_API_BASE_URL`: optional API origin. Leave it empty for LAN auto-detection. Use `http://10.0.2.2:8080` for an Android emulator.
- `EXPO_PUBLIC_API_PORT`: gateway port, default `8080`.
- `MOBILE_LAN_HOST`: the computer's Wi-Fi/Ethernet IPv4 address. Set it only if the script picks the wrong network adapter (it prefers Wi-Fi, then Ethernet, and skips virtual adapters).
- `EXPO_PUBLIC_AUTH_ENABLED`: backend authentication toggle, default `true`.
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`: Web OAuth client ID used to obtain the Google ID token; it must also be listed in the backend `GOOGLE_CLIENT_IDS`. When empty, email sign-in still works.
- `EXPO_PUBLIC_WEB_APP_URL`: optional learner website origin. Links to the website (privacy policy, learning path) open there; when empty they are hidden.
- `EXPO_PUBLIC_HIDE_IOS_KEY_ACTIVATION`: set `true` for an App Store build to hide activation-key entry on iOS.

To run Metro through a remote tunnel, set `EXPO_PUBLIC_API_BASE_URL` to an HTTPS origin and run `npm run start:remote`. Do not use Expo's tunnel host as the API host.

## Build the development build yourself

Only needed when you do not have the provided APK, or after changing native parts (plugins, permissions in `app.json`).

```powershell
npx expo prebuild --platform android
cd android
.\gradlew assembleDebug
```

This needs the Android SDK (set `ANDROID_HOME`) and the Firebase project's `google-services.json` in the mobile folder. That file is private configuration, so it is not part of the source. The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. EAS builds use the `development` profile in `eas.json`.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npx expo install --check
```

## Features

The tab bar has Today, Flashcards, Games, Notifications and Profile.

- **Today**: the IELTS practice home, with the test in progress, the four skills with their latest result, quick part-sized practice, work waiting for grading, a daily tip and the placement test.
- **Listening**: plays each section with practice controls, or only once in exam mode.
- **Reading**: the passage full screen with the questions in a draggable panel. Long-press a word to open a menu (Highlight, Note, Translate); tap further words to stretch the selection over a paragraph; tap a highlight to remove it. Translate shows the meaning and saves the words to the Flashcards notebook.
- **Writing**: practice mode (by part, guide, model answer, dictionary) and exam mode (countdown); AI or teacher grading (Premium plan), with the marked results.
- **Speaking**: reads the questions aloud, records 16 kHz WAV answers kept on the device until sent, and shows the AI grade with pronunciation per word and sound, or the teacher's review.
- Results, explanations, submission history and teacher review status match the web app.
- **Flashcards**: decks (create, edit, add cards), a notebook of words saved while reading, card study and progress.
- **Games**: Wordly and Rocket, with room setup, multiplayer lobby, server-synchronized play, hints, ranking and match results.
- **Notifications**: a paged inbox grouped by day, unread filter, badge, mark all as read, deleting read notices, and notification and email preferences. A grading notice opens the graded answer; a Premium notice opens the profile.
- **Profile**: account details, points wallet, Premium plan and teacher grading credits, key activation, email verification, password change, sign-in sessions and account deletion.

Course learning, mock exams and the community are not part of the mobile app; they live on the web.

The microphone permission text lives in the `expo-audio` plugin of `app.json`; changing it requires a new development build.
