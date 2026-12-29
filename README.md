# AgentDesk app

One Expo app for the AgentDesk clinic. It runs on iOS, Android, and the web. The Express API in `backend/` owns login and clinic data. This app never connects to Supabase and holds no server secrets.

The user's role, as the server reports it, decides which workspace opens: Patient, Admin, Receptionist, or Doctor. The UI/UX is approved and frozen as **Frontend v1.0**. Do not redesign screens or change design tokens. [`docs/08-frontend-v1.md`](../docs/08-frontend-v1.md) has the freeze rules, which screens call the real API, which are demo-only, and which checks are still outstanding.

This file is how to run and check the app.

## Requirements

- Node.js 24 or newer, the same as the API. Tests use the built-in `node --test` runner on `.ts` files.
- The API from `backend/`, running, if you want to sign in. The app starts without it and shows its sign-in screen.
- For native runs: Xcode with an iOS simulator, or Android Studio with an emulator. The web needs only a browser.

Install dependencies in this folder (`npm install`). The frontend has its own `package-lock.json` (plan 76). The design tokens are the local workspace package `@agentdesk/design-tokens` in `packages/design-tokens/`.

## Configure

```bash
cp .env.example .env
```

Never commit `.env`. Anything named `EXPO_PUBLIC_*` is built into the app bundle, so never put the database password, the JWT secret, the Resend key, or the Supabase service-role key here.

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | Base URL of the API. Defaults to `http://localhost:3000`. On a phone or emulator, use an address that device can reach, not `localhost`. |
| `EXPO_PUBLIC_DEMO_DATA` | Set to `1` to turn on demo mode in a development build. Leave it out otherwise. See [Demo mode](#demo-mode). |

Restart `npm start` after changing `.env`. Expo reads it only at start.

## Run

Start the API first, in `backend/`:

```bash
npm run dev
```

Wait for `API listening on port 3000`. Then, from `frontend/`:

```bash
npm start
```

From the repository root, `npm run dev:frontend` does the same thing.

| Command | Opens |
|---|---|
| `npm start` | Expo dev server. Press `i`, `a`, or `w` in that terminal. |
| `npm run ios` | iOS simulator |
| `npm run android` | Android emulator |
| `npm run web` | Browser at `http://localhost:8081` |

The API allows browser calls only from the origins in `CORS_ALLOWED_ORIGINS` on the server (plan 75). Locally that is `http://localhost:8081` and `http://127.0.0.1:8081`. A web tab on any other origin or port is blocked by CORS. Native apps send no `Origin` and are not affected.

### Run the web app with Docker

From the repository root (plan 63). This runs the exported **web** build on port 8081. iOS and Android still use `npm start` and Expo Go. Port 8081 is shared, so stop `npm start` first.

The image builds from `frontend/` alone, with its own lockfile (plan 76). No backend file enters it, and `.dockerignore` is an allow-list. `docker compose up -d --build` also starts the backend. To build only the web image, run `docker build -t agentdesk-web ./frontend`.

Mac browser only:

```bash
docker compose up -d --build
```

Open `http://localhost:8081`.

From a phone browser on the same Wi-Fi (plan 64), replace `<mac-lan-ip>` with the Mac's IP (`ipconfig getifaddr en0`):

1. In your local `backend/.env` only, add the phone's origin to the list: `CORS_ALLOWED_ORIGINS=http://localhost:8081,http://127.0.0.1:8081,http://<mac-lan-ip>:8081`
2. Build with that API address:

   ```bash
   WEB_API_URL=http://<mac-lan-ip>:3000 docker compose up -d --build
   ```

3. On the phone, open `http://<mac-lan-ip>:8081`.

`EXPO_PUBLIC_API_URL` is baked in when the image is built: Docker does not read `frontend/.env`. Rebuild after changing the IP or any frontend code. This is plain HTTP on the home network, for testing only.

The two AI assistants are off in the Docker web build unless you turn them on (plan 73):

```bash
WEB_AI_ASSISTANT=1 WEB_PATIENT_AI=1 docker compose up -d --build
```

`WEB_AI_ASSISTANT` turns on the staff Ask AI assistant and `WEB_PATIENT_AI` the patient assistant. Each can be set alone. The server still decides through `GET /ai/status`: the patient assistant also needs `AI_PATIENT_ASSISTANT=1` in `backend/.env`, and both need a local model (`LOCAL_LLM_URL`), which the server accepts only in development. To try them, run `npm run dev:local-ai` in `backend/`.

The app scheme is `agentdesk`, set in `app.json`. Email links from the API open `agentdesk://...` when `FRONTEND_URL` is unset on the server.

## Check it

With the API running and `npm run web` open:

1. `/` shows onboarding. Finish it and the sign-in screen opens. On the next visit onboarding is skipped.
2. Sign up from `/sign-up`. The new account opens the patient workspace.
3. Sign out, then sign in again with the same email and password. The same workspace opens.
4. Open a different workspace by hand, for example `/staff/admin`, while signed in as a patient. The app sends you back to your own workspace. The server still checks the token and role on every request.
5. Book a visit from **Find Doctors**, then open **Appointments**. The visit is there. With a second session open as that doctor, the visit appears there without a reload.

Test staff accounts belong in the separate staging Supabase project only, never the real-data database.

## Screens

| Route | What you see |
|---|---|
| `/` | Onboarding, then sign-in |
| `/sign-in`, `/sign-up`, `/reset-password` | Account screens. Sign-in calls the API and stores the session. |
| `/home` | Sends a signed-in user to their workspace, and anyone else to sign-in |
| `/patient/...` | Patient workspace: overview, profile setup, find doctors and favourites, book, reschedule and cancel visits, notifications, prescriptions, medical records, profile |
| `/staff/admin/...` | Admin workspace: dashboard, appointments, patients, doctors, staff accounts, visit changes, approvals |
| `/staff/receptionist/...` | Receptionist workspace: dashboard, appointments, patients, doctors, requests |
| `/staff/doctor/...` | Doctor workspace: overview, own visits, own patients with the Ask AI summary, schedule, change requests, profile, notifications |
| `/design-system` | Colors, type, icons, and components. Development builds only. A production build redirects to `/`. |

Patient **Payments** and the patient **AgentDesk AI** assistant are not built. They show a "Coming soon" screen and change nothing.

## Demo mode

Demo mode is on only when both are true: the build is a development build (`__DEV__`), and `EXPO_PUBLIC_DEMO_DATA=1`. A production build never shows demo data.

In demo mode, clearly labelled sample doctors, free times, and visits appear, and staff screens add sample patients, approval requests, AI replies, and notifications. These screens exist only in demo mode:

- Admin **Approvals**
- Receptionist **Requests**
- The staff **Ask AI** panel. It is a scripted engine in `src/features/staff/assistant/`, not a real model.
- Doctor **Notifications**

Sample data lives in memory only. It is never sent to the server and never stored on the device. Approving a sample request changes only sample visits, never a real appointment.

## What stays on the device

Only these three keys. No patient records, appointments, or typed commands.

| Key | Holds | Stored in |
|---|---|---|
| `agentdesk.session` | Access and refresh token | Keychain / Keystore (`expo-secure-store`) on iOS and Android, `localStorage` on the web |
| `agentdesk.theme` | `light`, `dark`, or `system`. On the web, `system` removes the key. | AsyncStorage, or `localStorage` on the web |
| `agentdesk.onboarded` | `1` once onboarding is finished | AsyncStorage, or `localStorage` on the web |

## Live updates

After sign-in the app opens one WebSocket to the API. Events carry IDs only, never names or phone numbers, for example `appointment.changed` or `slots.changed`. A screen that hears one refetches through the REST API, so the server's role checks still decide what it may show. A burst of events turns into one refetch. The protocol is in `src/shared/live/protocol.ts`, and its close codes must match `backend/src/modules/live/live.server.ts`.

## Tests

```bash
npm test
npm run typecheck
npm run lint
```

Tests run with `node --test` against pure logic in `test/`: navigation, role routing, forms, calendars, the live protocol, demo fixtures, and design tokens. They do not need the API or a device. Signing in on a real screen is the check that the app and the API agree.

After editing `packages/design-tokens/tokens.json`, run `npm run tokens` to rebuild the CSS files. Tokens are frozen for v1.0. Ask before changing them.

## Layout

```
src/app/                    routes (Expo Router): patient/, staff/{admin,receptionist,doctor}/
src/features/auth/          sign-in, sign-up, password reset
src/features/onboarding/    first screens
src/features/launch/        launch screen
src/features/patients/      patient workspace, shell, demo fixtures
src/features/appointments/  free times, booking, visit details
src/features/doctors/       doctor directory and profiles
src/features/notifications/ notification lists
src/features/ai/            doctor Ask AI summary
src/features/staff/         admin, receptionist and doctor workspaces, demo store, Ask AI preview
src/features/design-system/ the /design-system page
src/shared/api/             calls to the Express API
src/shared/auth/            session, roles, route guards
src/shared/live/            live updates over WebSocket
src/shared/components/ui/   buttons, fields, text and other shared components
src/shared/theme/           colors, theme preference, motion
packages/design-tokens/     colors, type and spacing tokens
test/                       node:test files
```

Routes stay thin. A screen in `src/features/` owns the UI. Pieces used by more than one feature live in `src/shared/`.
