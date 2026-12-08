import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { useAuth } from "@/shared/auth/AuthProvider";
import { Avatar, Button, Text } from "@/shared/components/ui";
import { ProfileDetailsSkeleton } from "./skeletons/PatientSkeletons";
import { cn } from "@/shared/lib/cn";

import type { PatientView } from "../api/profile";
import { useOwnPatient } from "../hooks/useOwnPatient";
import { formatLongDate } from "../lib/clinic-time";
import { SectionError } from "./dashboard/SectionError";

const GENDER_LABEL = { male: "Male", female: "Female", other: "Other" } as const;

function Row({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View className={cn("flex-row items-start justify-between gap-4 px-4 py-3.5", !first && "border-t border-border")}>
      <Text variant="body-sm" tone="secondary">
        {label}
      </Text>
      <Text variant="body-sm" className="shrink text-right">
        {value}
      </Text>
    </View>
  );
}

/** "Tuesday, 5 March" plus the year for a birth date. */
function birthDate(iso: string) {
  return `${formatLongDate(iso).replace(/^\w+, /, "")} ${iso.slice(0, 4)}`;
}

function PatientDetails({ patient }: { patient: PatientView }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="h4" accessibilityRole="header">
          Patient details
        </Text>
        <Button title="Edit" variant="text" size="sm" onPress={() => router.push("/patient/profile/edit")} />
      </View>
      <View className="overflow-hidden rounded-lg border border-border bg-surface native:corner-squircle">
        <Row first label="Name" value={patient.fullName} />
        <Row label="Phone" value={patient.phone} />
        <Row label="Date of birth" value={birthDate(patient.dateOfBirth)} />
        <Row label="Gender" value={GENDER_LABEL[patient.gender]} />
        <Row label="Email" value={patient.email ?? "Not added"} />
        <Row label="Address" value={patient.address ?? "Not added"} />
      </View>
    </View>
  );
}

/** The account (from the session) and the patient record (GET /patients/me), with edit and sign out. */
export function PatientProfileScreen({ user }: { user: AuthUser }) {
  const { signOut } = useAuth();
  const patient = useOwnPatient();
  const [leaving, setLeaving] = useState(false);

  return (
    <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-[560px] gap-8 px-5 py-8">
      <View className="items-center gap-3">
        <Avatar name={user.fullName} src={user.avatarUrl ?? undefined} seed={user.id} size="lg" />
        <View className="items-center gap-0.5">
          <Text variant="h3" accessibilityRole="header">
            {patient.status === "ready" && patient.data ? patient.data.fullName : user.fullName}
          </Text>
          <Text variant="body-sm" tone="secondary">
            {user.email}
          </Text>
        </View>
      </View>

      {patient.status === "loading" ? (
        <ProfileDetailsSkeleton />
      ) : patient.status === "error" ? (
        <SectionError error={patient.error} onRetry={patient.reload} />
      ) : patient.data === null ? (
        <View className="gap-4 rounded-xl bg-canvas-subtle p-5 native:corner-squircle">
          <View className="gap-1">
            <Text variant="h4">Set up your patient profile</Text>
            <Text variant="body-sm" tone="secondary">
              Add your phone, date of birth, and a few details so the clinic can book and show your visits.
            </Text>
          </View>
          <Button title="Set up profile" onPress={() => router.push("/patient/setup")} />
        </View>
      ) : (
        <PatientDetails patient={patient.data} />
      )}

      <Button
        title="Sign out"
        variant="outline"
        loading={leaving}
        onPress={() => {
          setLeaving(true);
          void signOut().finally(() => router.replace("/sign-in"));
        }}
      />
    </ScrollView>
  );
}
