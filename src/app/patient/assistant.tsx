import { useLocalSearchParams } from "expo-router";

import { CarriedValue, PendingScreen } from "@/features/patients/components/PendingScreen";

export default function AssistantRoute() {
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  return (
    <PendingScreen
      stage="soon"
      icon="ai"
      title="AgentDesk AI is coming"
      description="Soon you'll be able to find doctors, explore open times, and manage visits by asking in English, Hindi, or Hinglish. The assistant isn't available yet, so nothing has been searched or booked."
    >
      {prompt ? <CarriedValue label="You wanted to ask" value={prompt} /> : null}
    </PendingScreen>
  );
}
