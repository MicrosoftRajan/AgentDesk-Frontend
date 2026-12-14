import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import type { AuthUser } from "@/shared/api/auth";
import { useAuth } from "@/shared/auth/AuthProvider";
import { ThemeSelector } from "@/shared/components/shell/ThemeSelector";
import { Avatar, Badge, Button, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatFee, layoutFor } from "../../../../patients/lib/layout";
import { getOwnDoctor } from "../../../api/doctor";
import { useSections } from "../../../hooks/useSections";
import { clinicDay } from "../../../lib/dashboard";
import { formatFullDate } from "../../../lib/doctor-patients";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard } from "../../SectionCard";
import { DetailLinesSkeleton } from "../../skeletons/ListRowsSkeleton";

/* The doctor's profile and settings (plan 38f). Real data only: the signed-in account (from the
session) and the doctor record from `GET /doctors/me`, resolved by the server from the token.
Read-only: there is no API to edit a profile or change a password, so neither is offered.
Settings are the device theme (the only allowed device preference) and Sign out. */

const LANGUAGES: Record<string, string> = { en: "English", hi: "Hindi", hinglish: "Hinglish" };
const NONE = [] as const;

export function DoctorProfileScreen({ user }: { user: AuthUser }) {
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const loaders = useMemo(() => ({ own: getOwnDoctor }), []);
  const own = useSections(loaders, NONE).sections.own;
  const { signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Profile and settings" description="Your account and doctor details. Ask the clinic admin to change them." />

      <SectionCard title="Account">
        <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
          <Avatar name={user.fullName} src={user.avatarUrl ?? undefined} seed={user.id} size="md" />
          <View className="min-w-0 flex-1">
            <Text variant="label" numberOfLines={1}>
              {user.fullName}
            </Text>
            <Text variant="caption" numberOfLines={1}>
              Doctor
            </Text>
          </View>
        </View>
        <View className="gap-3 p-5">
          <Line label="Email" value={user.email}>
            <Badge label={user.emailVerified ? "Verified" : "Not verified"} tone={user.emailVerified ? "success" : "warning"} />
          </Line>
          <Line label="Phone" value={user.phone ?? "Not added"} />
          <Line label="Language" value={LANGUAGES[user.languagePreference] ?? user.languagePreference} />
          <Line label="Member since" value={formatFullDate(clinicDay(new Date(user.createdAt)).today)} />
        </View>
      </SectionCard>

      <SectionCard title="Doctor details" refreshing={own.refreshing}>
        <SectionBody section={own} skeleton={<DetailLinesSkeleton rows={4} label="Loading your details" />}>
          {({ doctor }) =>
            doctor ? (
              <View className="gap-3 p-5">
                <Line label="Specialization" value={doctor.specialization} />
                <Line label="Qualification" value={doctor.qualification} />
                <Line label="Experience" value={`${doctor.experienceYears} ${doctor.experienceYears === 1 ? "year" : "years"}`} />
                <Line label="Consultation fee" value={formatFee(doctor.consultationFee)} />
                <Line label="Booking status">
                  <Badge label={doctor.isActive ? "Active" : "Inactive"} tone={doctor.isActive ? "success" : "neutral"} />
                </Line>
              </View>
            ) : (
              <Text variant="body-sm" tone="secondary" className="p-5">
                No doctor record is linked to this account yet. Ask the clinic admin to set it up.
              </Text>
            )
          }
        </SectionBody>
      </SectionCard>

      <SectionCard title="Appearance" subtitle="Saved on this device only">
        <View className="p-5">
          <ThemeSelector variant="segmented" />
        </View>
      </SectionCard>

      <SectionCard title="Security">
        <View className="gap-4 p-5">
          <Text variant="body-sm" tone="secondary">
            Changing your password isn&apos;t available in the app yet. Ask the clinic admin if you need it reset.
          </Text>
          <View className="flex-row">
            <Button
              title={leaving ? "Signing out…" : "Sign out"}
              variant="destructive"
              size="md"
              disabled={leaving}
              onPress={() => {
                setLeaving(true);
                void signOut().finally(() => router.replace("/sign-in"));
              }}
            />
          </View>
        </View>
      </SectionCard>
    </ScrollView>
  );
}

function Line({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="body-sm" tone="secondary">
        {label}
      </Text>
      <View className="min-w-0 flex-1 flex-row items-center justify-end gap-2">
        {value ? (
          <Text variant="body-sm" numberOfLines={1} className="min-w-0 shrink text-right font-inter-medium">
            {value}
          </Text>
        ) : null}
        {children}
      </View>
    </View>
  );
}
