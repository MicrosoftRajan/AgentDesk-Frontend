import { useLocalSearchParams } from "expo-router";

import { CarriedValue, PendingScreen } from "@/features/patients/components/PendingScreen";

type LiveModule = typeof import("@/features/patients/assistant/LivePatientAssistant");

/* Plan 70g (Q3): the live patient assistant loads only behind the literal app switch, and never in
demo mode. Expo inlines EXPO_PUBLIC_* at build time, so a build without the switch drops the require
and this route is exactly today's "coming soon" screen. With the switch, the screen still shows
"coming soon" unless the server says the patient assistant is available. */
const live: LiveModule | null =
  process.env.EXPO_PUBLIC_PATIENT_AI === "1" && !(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1")
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("@/features/patients/assistant/LivePatientAssistant") as LiveModule)
    : null;

export default function AssistantRoute() {
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  const soon = (
    <PendingScreen
      stage="soon"
      icon="ai"
      title="AgentDesk AI is coming"
      description="Soon you'll be able to find doctors, explore open times, and manage visits by asking in English, Hindi, or Hinglish. The assistant isn't available yet, so nothing has been searched or booked."
    >
      {prompt ? <CarriedValue label="You wanted to ask" value={prompt} /> : null}
    </PendingScreen>
  );
  return live ? <live.LivePatientAssistant prompt={prompt ?? ""} fallback={soon} /> : soon;
}
