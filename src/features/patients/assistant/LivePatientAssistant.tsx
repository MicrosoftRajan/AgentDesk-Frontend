import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { PatientAssistant } from "./PatientAssistant";
import { usePatientAiStatus } from "./status";

/* Plan 70g: the live patient assistant, loaded by the route only behind the literal
EXPO_PUBLIC_PATIENT_AI switch. It shows only while GET /ai/status says the patient surface is open;
otherwise (switch off on the server, model down, or the call failed) the route's "coming soon"
screen stays. Nothing here reads demo fixtures. */
export function LivePatientAssistant({ prompt, fallback }: { prompt: string; fallback: ReactNode }) {
  const status = usePatientAiStatus();
  if (status === "loading") {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator />
      </View>
    );
  }
  return status === "open" ? <PatientAssistant prompt={prompt} /> : <>{fallback}</>;
}
