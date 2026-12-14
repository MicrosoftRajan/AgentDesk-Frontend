/* Plan 70e (Q4): the app-side switch for the live AgentDesk AI and real approval cards. Expo inlines
EXPO_PUBLIC_* values at build time, so a build without EXPO_PUBLIC_AI_ASSISTANT=1 never shows them,
whatever the server says. Not a secret. Demo mode wins: with the demo guard on, the sample
assistant and sample approvals run instead, as before. */
export const AI_ASSISTANT_SWITCH: boolean = process.env.EXPO_PUBLIC_AI_ASSISTANT === "1" && !(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1");
