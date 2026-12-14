import { router } from "expo-router";
import { ScrollView, View } from "react-native";

import { Button, Text, useToast } from "@/shared/components/ui";

import { updateOwnPatient, type PatientView } from "../../api/profile";
import { useOwnPatient } from "../../hooks/useOwnPatient";
import { changedFields, valuesFromPatient } from "../../lib/patient-form";
import { SectionError } from "../dashboard/SectionError";
import { ProfileFormSkeleton } from "../skeletons/PatientSkeletons";
import { PatientDetailsForm } from "./PatientDetailsForm";

const backToProfile = () => (router.canGoBack() ? router.back() : router.replace("/patient/profile"));

/** Edits the patient record (PATCH /patients/me), sending only the fields that changed. */
export function PatientEditScreen() {
  const patient = useOwnPatient();
  const toast = useToast();

  return (
    <ScrollView
      className="flex-1"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerClassName="mx-auto w-full max-w-[560px] gap-8 px-5 py-8"
    >
      <Text variant="h3" accessibilityRole="header">
        Edit your details
      </Text>
      {patient.status === "loading" ? (
        <ProfileFormSkeleton />
      ) : patient.status === "error" ? (
        <SectionError error={patient.error} onRetry={patient.reload} />
      ) : patient.data === null ? (
        <View className="gap-4">
          <Text variant="body" tone="secondary">
            There&apos;s no patient profile to edit yet.
          </Text>
          <Button title="Set up profile" onPress={() => router.replace("/patient/setup")} />
        </View>
      ) : (
        <EditForm patient={patient.data} onSaved={() => {
          toast({ message: "Details updated", tone: "success" });
          backToProfile();
        }} />
      )}
    </ScrollView>
  );
}

function EditForm({ patient, onSaved }: { patient: PatientView; onSaved: () => void }) {
  const original = {
    fullName: patient.fullName,
    phone: patient.phone,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    email: patient.email,
    address: patient.address,
  };
  return (
    <PatientDetailsForm
      initial={valuesFromPatient(original)}
      submitLabel="Save changes"
      secondaryAction={{ label: "Cancel", onPress: backToProfile }}
      onSubmit={async (details) => {
        const changes = changedFields(original, details);
        // Nothing changed: the server would reject an empty body, so just go back.
        if (Object.keys(changes).length > 0) await updateOwnPatient(changes);
        onSaved();
      }}
    />
  );
}
