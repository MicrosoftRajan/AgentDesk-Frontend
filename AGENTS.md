This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Project rules

The project policy is the root [`../AGENTS.md`](../AGENTS.md). It covers how to work (one plan at a time in `prompts/`), booking, Cohere, privacy, the "Never" list, and asking before adding a library. Follow it. This file adds only frontend-specific guidance. If anything here conflicts with the root `AGENTS.md`, the root file wins: stop and ask.

## Frontend UI/UX v1.0 is frozen

**Frontend UI/UX v1.0 is frozen.** The Patient, Admin, Receptionist and Doctor workspaces are approved. Do not redesign existing screens, modify design tokens, change the established design language, introduce new UI libraries or replace existing components without a genuine technical reason.

- Preserve the existing design tokens.
- Preserve typography, colors and spacing.
- Preserve responsive layouts and navigation.
- Preserve role-based routing and authorization guards.
- Keep demo functionality separate from production functionality.
- Never describe demo-only features as backend-integrated.
- New features must follow the approved design system.
- **Plan 69 paused (2026-12-14, plan 72):** native phones keep the v1.0 website look. Native-only code (`X.tsx` / `X.web.tsx` pairs) is allowed only for compatibility and phone-size layout, never for a new look, and the website must stay identical. The plan 69 phone home stays in `phone/`, unused. See `prompts/72-native-parity.md`.
- **Exception (plan 71, approved 2026-12-13):** the two AI assistant surfaces (the staff full-screen Ask AI layer and the live `/patient/assistant` screen) may be redesigned on every platform, following `prompts/71-ai-assistant-redesign.md`. Every other screen, `tokens.json` and the shared `ui/` library stay frozen.

Reference: [`docs/08-frontend-v1.md`](../docs/08-frontend-v1.md).

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

> **AgentDesk notes:**
> - `npx expo lint` must pass with 0 errors and 0 warnings (plan 77), along with `npx tsc --noEmit` and `npm test`. Don't switch a rule off to pass. A line-level `eslint-disable` needs a written reason and approval.
> - Use `npx expo install` to add a package only after the root rule "ask before you add a library" has been followed.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
