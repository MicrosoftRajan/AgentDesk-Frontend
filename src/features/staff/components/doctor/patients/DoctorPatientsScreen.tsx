import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Icon, Input, keyboardScroll, Text } from "@/shared/components/ui";
import { usePullToRefresh } from "@/shared/hooks/usePullToRefresh";
import { cn } from "@/shared/lib/cn";

import { formatVisit } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { useDoctorDemoState, sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { useDoctorPatientDirectory } from "../../../hooks/useDoctorPatients";
import { clinicDay, STATUS_LABELS } from "../../../lib/dashboard";
import { sampleVisitRows } from "../../../lib/doctor-appointments";
import { formatFullDate, searchDirectory, type DirectoryEntry } from "../../../lib/doctor-patients";
import { doctorPaths } from "../../../paths";
import { LauncherPill } from "../../assistant/LauncherPill";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard } from "../../SectionCard";
import { PersonRowsSkeleton } from "../../skeletons/ListRowsSkeleton";
import { SampleVisitsBanner } from "../appointments/SampleVisitsBanner";

/**
 * The doctor's patients (plan 38d), built from the doctor's own appointments: anyone with a
 * scheduled, completed or no-show visit with them in the last year, or upcoming — the same rule
 * the server uses to let a doctor open a record. Name search runs on the device over that complete
 * list (no doctor search endpoint exists); the text stays in memory, never in the URL. No medical
 * records: the data model has none, and medical notes are not shown (decision 5).
 * Plan 39e: each real patient row has Ask AI, which opens that patient's profile with the
 * read-only summary open. Sample rows (demo mode) open a labelled on-device sample summary instead.
 */
export function DoctorPatientsScreen() {
  const pull = usePullToRefresh();
  const directory = useDoctorPatientDirectory();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [text, setText] = useState("");
  const today = clinicDay(new Date()).today;

  return (
    <ScrollView className="flex-1" {...keyboardScroll} refreshControl={pull} contentContainerClassName={cn("mx-auto w-full max-w-[1280px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader title="Patients" description="People with a visit with you in the last 12 months, or one coming up." />
      <View className={phone ? "" : "max-w-[480px]"}>
        <Input
          label="Search by name"
          icon="search"
          value={text}
          onChangeText={setText}
          placeholder="Type a name"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>

      <SectionCard
        title="Your patients"
        subtitle={
          directory.status === "ready"
            ? directory.data.complete
              ? `${directory.data.entries.length} ${directory.data.entries.length === 1 ? "patient" : "patients"} · since ${formatFullDate(directory.data.since)}`
              : "Showing patients from your 1,000 most recent visits; older ones may be missing"
            : undefined
        }
        refreshing={directory.refreshing}
      >
        <SectionBody
          section={directory}
          isEmpty={(d) => d.entries.length === 0}
          empty={{ icon: "users", title: "No patients yet", description: "Patients appear here once they have a visit with you." }}
          skeleton={<PersonRowsSkeleton rows={6} gap={3} label="Loading patients" />}
        >
          {(d) => {
            const rows = searchDirectory(d.entries, text);
            if (rows.length === 0) {
              return (
                <Text variant="body-sm" tone="secondary" className="p-5">
                  No patient matches “{text.trim()}”.
                </Text>
              );
            }
            return (
              <View accessibilityRole="list">
                {rows.map((p, i) => (
                  <PatientRow key={p.id} entry={p} today={today} first={i === 0} phone={phone} />
                ))}
              </View>
            );
          }}
        </SectionBody>
      </SectionCard>

      <SamplePatientsSection text={text} phone={phone} />
    </ScrollView>
  );
}

function PatientRow({ entry, today, first, phone }: { entry: DirectoryEntry; today: string; first: boolean; phone: boolean }) {
  const detail = entry.next
    ? `Next: ${formatVisit(entry.next.date, entry.next.startTime, today)}`
    : entry.last
      ? `Last: ${formatVisit(entry.last.date, entry.last.startTime, today)} · ${STATUS_LABELS[entry.last.status]}`
      : "";
  // The row's tap target and the Ask AI pill are siblings, never nested: a button inside a button
  // is invalid on the web and confusing for screen readers. The full-row Pressable sits underneath;
  // the content above lets touches pass through to it (pointerEvents), except on the pill.
  return (
    <View className={cn("relative", !first && "border-t border-border")}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${entry.fullName}. ${detail}. Open record`}
        onPress={() => router.push(doctorPaths.patient(entry.id))}
        className="absolute inset-0 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent"
      />
      <View pointerEvents="box-none" className="flex-row items-center gap-3 px-5 py-3">
        <View pointerEvents="none" className="min-w-0 flex-1 flex-row items-center gap-3">
          <Avatar name={entry.fullName} seed={entry.id} size="sm" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
              {entry.fullName}
            </Text>
            <Text variant="caption" numberOfLines={1}>
              {detail}
            </Text>
          </View>
          {/* Phones drop the visit count to make room for Ask AI. */}
          {phone ? null : (
            <Text variant="caption" tone="secondary">
              {entry.visits} {entry.visits === 1 ? "visit" : "visits"}
            </Text>
          )}
        </View>
        <LauncherPill
          open={false}
          compact={false}
          accessibilityLabel={`Ask AI about ${entry.fullName}`}
          onPress={() => router.push(doctorPaths.patientAskAi(entry.id))}
        />
        <View pointerEvents="none">
          <Icon name="chevron-right" size="sm" tone="tertiary" />
        </View>
      </View>
    </View>
  );
}

/** Demo mode only: the sample doctor's sample patients, apart from the real list and labelled. No phone numbers. */
function SamplePatientsSection({ text, phone }: { text: string; phone: boolean }) {
  const state = useDoctorDemoState();
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state) return null;
  const visits = sampleVisitRows(state, sampleSelfDoctorId(state));
  const patients = searchDirectory(state.patients, text).map((p) => ({ ...p, count: visits.filter((v) => v.visit.patientId === p.id).length }));
  return (
    <View className="gap-4">
      <SampleVisitsBanner />
      <SectionCard title="Sample patients" subtitle="Dr Arjun Sharma (Sample)">
        {patients.length === 0 ? (
          <Text variant="body-sm" tone="secondary" className="p-5">
            No sample patient matches.
          </Text>
        ) : (
          <View accessibilityRole="list">
            {patients.map((p, i) => (
              // Tap target and Ask AI are siblings, never nested (same pattern as PatientRow).
              <View key={p.id} className={cn("relative", i > 0 && "border-t border-border")}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Sample patient: ${p.fullName}. Open`}
                  onPress={() => router.push(doctorPaths.samplePatient(p.id))}
                  className="absolute inset-0 web:transition-colors web:hover:bg-surface-secondary active:bg-surface-secondary web:focus-visible:outline-2 web:focus-visible:outline-accent"
                />
                <View pointerEvents="box-none" className="flex-row items-center gap-3 px-5 py-3">
                  <View pointerEvents="none" className="min-w-0 flex-1 flex-row items-center gap-3">
                    <Avatar name={p.fullName} seed={p.id} size="sm" />
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="body-sm" numberOfLines={1} className="font-inter-medium">
                        {p.fullName}
                      </Text>
                      <Text variant="caption" numberOfLines={1}>
                        Born {formatFullDate(p.dateOfBirth)} · {p.count} sample {p.count === 1 ? "visit" : "visits"}
                      </Text>
                    </View>
                    {/* Phones drop the Sample badge for room; every name already ends in "(Sample)". */}
                    {phone ? null : <Badge label="Sample" tone="neutral" />}
                  </View>
                  <LauncherPill
                    open={false}
                    compact={false}
                    accessibilityLabel={`Ask AI about ${p.fullName}`}
                    onPress={() => router.push(doctorPaths.samplePatientAskAi(p.id))}
                  />
                  <View pointerEvents="none">
                    <Icon name="chevron-right" size="sm" tone="tertiary" />
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </View>
  );
}
