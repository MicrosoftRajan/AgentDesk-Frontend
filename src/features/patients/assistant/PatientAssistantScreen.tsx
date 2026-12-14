import { KeyboardAvoidingView, Platform, View } from "react-native";

import { AssistantBackdrop } from "@/shared/assistant/visual/AssistantBackdrop";

import { PatientAssistantPanel } from "./PatientAssistantPanel";
import { PatientConfirm } from "./PatientConfirm";
import { usePatientAssistant } from "./usePatientAssistant";

/* Plan 70g: the live patient assistant on the website and native tablets, inside the patient shell's
content area, over the same animated gradient as the staff assistant. The conversation lives in
memory for this visit to the screen only. */
export function PatientAssistantScreen({ prompt }: { prompt: string }) {
  const assistant = usePatientAssistant();
  return (
    <View className="flex-1">
      <AssistantBackdrop />
      {/* Plan 71: native tablets lift the composer above the keyboard too (no-op on the web). */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "height" : undefined}
        className="flex-1"
      >
        <PatientAssistantPanel assistant={assistant} prompt={prompt} />
      </KeyboardAvoidingView>
      <PatientConfirm assistant={assistant} />
    </View>
  );
}
