import { KeyboardAvoidingView, Platform, View } from "react-native";

import { AssistantBackdrop } from "@/shared/assistant/visual/AssistantBackdrop";

import { PatientAssistantPanel } from "../PatientAssistantPanel";
import { PatientConfirm } from "../PatientConfirm";
import { usePatientAssistant } from "../usePatientAssistant";

/* Plan 70g, phone variant (plan 69 rules: native phones only, reached through the PatientAssistant
seam). The same conversation edge to edge, with the composer lifted above the keyboard. */
export function PatientAssistantPhone({ prompt }: { prompt: string }) {
  const assistant = usePatientAssistant();
  return (
    <View className="flex-1">
      <AssistantBackdrop />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
        <PatientAssistantPanel assistant={assistant} prompt={prompt} />
      </KeyboardAvoidingView>
      <PatientConfirm assistant={assistant} />
    </View>
  );
}
