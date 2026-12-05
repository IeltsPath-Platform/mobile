# IELTSPath Mobile

React Native app with Expo Router. Backend and frontend live in sibling folders.

## Start the mobile app

```powershell
# From the repository root, with Docker Desktop running:
cd backend
.\scripts\start-dev.ps1

# Start Expo Go from the mobile project:
cd ..\mobile
npm ci
npm start
```

The backend script creates a git-ignored local `.env` with fresh development secrets when needed, then builds and starts the Compose stack. It never overwrites an existing `.env` or removes database volumes. Wait until services are healthy before opening the app. Scan the Expo QR code with Expo Go on a phone connected to the same Wi-Fi as the computer. The mobile startup script chooses the computer's LAN address and starts a bridge to the API Gateway on port 8080.

`npm run backend:check` inspects gateway health and Docker service status without changing or restarting services.

For an iPhone on the same Wi-Fi, run `npm run ios` on Windows and scan the Expo QR with Expo Go. The iOS Simulator requires macOS. For a remote Metro tunnel, set `EXPO_PUBLIC_API_BASE_URL` to an HTTPS API origin, then run `npm run start:remote`.

## API connection settings

`npm ci` creates `.env` from `.env.example` when `.env` is missing. Same-Wi-Fi Expo Go use normally needs no API URL edit.

- `EXPO_PUBLIC_API_BASE_URL`: optional API origin. Leave unset for LAN auto-detection. Use `http://10.0.2.2:8080` for an Android emulator or `http://localhost:8080` for the iOS Simulator.
- `EXPO_PUBLIC_API_PORT`: optional gateway port, default `8080`.
- `MOBILE_LAN_HOST`: optional override for the PC's Wi-Fi/Ethernet IPv4 address. The startup script automatically prefers Wi-Fi, then Ethernet, and skips common virtual adapters; set this only if automatic selection picks the wrong network.
- `EXPO_PUBLIC_AUTH_ENABLED`: backend authentication toggle, default `true`.
- `EXPO_PUBLIC_WEB_APP_URL`: optional learner website origin. Learning-path links of the practice results ("Luyện lỗi này", course and knowledge history) open there; leave empty to hide them.
- `EXPO_PUBLIC_HIDE_IOS_KEY_ACTIVATION`: set `true` for an App Store build to hide activation-key entry on iOS.

A physical phone and PC must share Wi-Fi. The bridge binds the selected PC LAN address and forwards HTTP uploads and WebSocket traffic to the local backend. Do not use Expo's tunnel host as the API host.

## Check, test, and build

```powershell
npm run backend:check
npm run typecheck
npm test
npx expo install --check
npx expo-doctor
```

## Mobile features

The tab bar provides Today, Flashcards, Games, Notifications, and Profile. Today is the IELTS practice home: the test in progress, the four skills with their latest result, quick part-sized practice, work waiting for grading and a daily tip. Listening plays each section with practice controls or once in exam mode; Reading shows the passage full screen with the questions in a draggable panel; long-press a word and a menu opens next to it (Highlight, Note, Translate), tap further words to stretch the selection over a whole paragraph or several, and tap a highlight to remove it as a whole; Translate shows the meaning of the words and saves them to the Flashcards notebook; Writing has practice (parts, guide, model answer, dictionary) and exam (countdown) modes, AI or teacher grading, and the marked results; Speaking reads the questions aloud, records 16 kHz WAV answers kept on the device until sent, and shows the AI grade with pronunciation per word and sound. Results, reviews with explanations, submission history and teacher review status match the web app. The microphone permission text lives in the `expo-audio` plugin of `app.json`, so a new development build is needed after changing it. Notifications include a paged inbox grouped by day, an unread filter and badge, mark-all-read, deleting one or all read notices, and notification and email preferences; a teacher review notice opens the graded answer and a Premium notice opens the profile. Community is not part of the mobile app. Wordly includes room setup, multiplayer lobby, server synchronized play, hints, ranking, and match results.
