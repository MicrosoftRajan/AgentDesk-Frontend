import { router } from "expo-router";
import { ScrollView, View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { ApiError } from "@/shared/api/client";
import { Logo, Text, useToast } from "@/shared/components/ui";

import { createOwnPatient } from "../../api/profile";
import { initialValues } from "../../lib/patient-form";
import { PatientDetailsForm } from "./PatientDetailsForm";

/**
 * Creates the patient record for a new account (POST /patients). Success feedback appears only
 * after the server confirms. If a record already exists (set up elsewhere), there is nothing to
 * create, so the patient simply continues to Overview.
 *
 * This is the second step of sign-up, so it keeps sign-up's light card and the AgentDesk logo
 * whatever the theme (prompts 42 and 43).
 */
export function PatientSetupScreen({ user }: { user: AuthUser }) {
  const toast = useToast();

  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerClassName="mx-auto w-full max-w-[600px] px-4 py-6"
    >
      <View className="gap-8 rounded-2xl border border-onboard-light-line bg-onboard-light-canvas p-5 shadow-card native:corner-squircle">
        <View className="flex-row items-center gap-4">
          <View className="flex-1 gap-2">
            <Text variant="h3" tone="light" accessibilityRole="header">
              Set up your patient profile
            </Text>
            <Text variant="body" tone="lightMuted">
              The clinic needs a few details to book and show your visits. You can change them later in Profile.
            </Text>
          </View>
          <Logo variant="mark" size="lg" />
        </View>
        <PatientDetailsForm
          tone="light"
          initial={initialValues(user)}
          submitLabel="Save and continue"
          secondaryAction={{ label: "Not now", onPress: () => router.replace("/patient") }}
          onSubmit={async (details) => {
            try {
              await createOwnPatient(details);
              toast({ message: "Profile saved", tone: "success" });
            } catch (error) {
              if (!(error instanceof ApiError && error.code === "PATIENT_EXISTS")) throw error;
              toast({ message: "Your profile was already set up" });
            }
            router.replace("/patient");
          }}
        />
      </View>
    </ScrollView>
  );
}
