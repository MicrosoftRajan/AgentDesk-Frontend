# AgentDesk app

One Expo app for the clinic. It runs on iOS, Android, and the web. The Express API in `backend/` owns login and clinic data. This app does not connect to Supabase.

The UI/UX is approved and frozen as **Frontend v1.0**, with four workspaces: Patient, Admin, Receptionist and Doctor. See [`docs/08-frontend-v1.md`](../docs/08-frontend-v1.md) for the freeze rules, which screens use the real API, which are demo-only, and which checks are still outstanding.

## Requirements

- Node.js, with dependencies installed from the repository root (`npm install`). This package is the `frontend` workspace.
- The API from `backend/`, if you want a server to talk to. The app starts without it.

## Configure

```bash
cp .env.example .env
```

`EXPO_PUBLIC_API_URL` defaults to `http://localhost:3000`, which is the API port. Leave `.env` untracked. Do not put the database password, the JWT secret, or the Resend key in this app.

## Run

Start the API first, in `backend/`:

```bash
npm run dev
```

Then, from `frontend/`:

```bash
npm start
```

From the repository root, `npm run dev:frontend` does the same thing.

| Command | Opens |
|---|---|
| `npm start` | Expo dev server. Press `i`, `a`, or `w` from that terminal. |
| `npm run ios` | iOS simulator |
| `npm run android` | Android emulator |
| `npm run web` | Browser at `http://localhost:8081` |

The API allows browser calls from `http://localhost:8081` and `http://127.0.0.1:8081`. A web tab on another origin is blocked by CORS.

The app scheme is `agentdesk`, set in `app.json`. Email links from the API use `agentdesk://` when `FRONTEND_URL` is unset on the server.

## Screens

| Route | What you see |
|---|---|
| `/` | Onboarding. Continues to sign-in. |
| `/sign-in`, `/sign-up`, `/reset-password` | Account screens. Sign-in calls the API and stores the session. Public sign-up creates patients only. |
| `/patient/...` | Patient workspace: overview, find doctors, book, reschedule and cancel visits, notifications, profile. |
| `/staff/admin/...` | Admin workspace: dashboard, appointments, patients, doctors, staff accounts. |
| `/staff/receptionist/...` | Receptionist workspace: dashboard, appointments, patients, doctors. |
| `/staff/doctor/...` | Doctor workspace: overview, own visits, patients with Ask AI summary, schedule, profile. |
| `/design-system` | Colors, type, icons, and components. Development builds only. A production build redirects to `/`. |

After sign-in, the user's role (from the server) opens their workspace; any other workspace redirects them back. The server still checks the token and role on every request.

Demo mode (`__DEV__` and `EXPO_PUBLIC_DEMO_DATA=1`) adds labelled sample data and these demo-only screens: Admin Approvals, Receptionist Requests, the staff Ask AI panel (scripted, not Cohere) and Doctor Notifications. The full list is in `docs/08-frontend-v1.md`.

## Layout

```
src/app/                  routes (Expo Router): patient/, staff/{admin,receptionist,doctor}/
src/features/auth/        sign-in, sign-up, password reset
src/features/onboarding/  first screens
src/features/patients/    patient workspace, shell, demo fixtures
src/features/appointments/ doctor search, free times, booking, visit details
src/features/staff/       admin, receptionist and doctor workspaces, demo store, Ask AI preview
src/features/design-system/
src/shared/components/ui/ buttons, fields, text and other shared components
src/shared/api/           calls to the Express API
src/shared/auth/          session, roles, route guards
src/shared/live/          live updates over WebSocket
src/shared/theme/         colors and motion
```

Routes stay thin. A screen in `src/features/` owns the UI. Shared pieces live in `src/shared/`.

Patient records, appointments, and typed commands stay on the server. Only the login session, the theme preference and the onboarding-completed flag are stored on the device.
