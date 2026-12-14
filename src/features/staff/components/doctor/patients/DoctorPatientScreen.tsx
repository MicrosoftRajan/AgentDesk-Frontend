import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Button, Card, EmptyState, Text } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { layoutFor } from "../../../../patients/lib/layout";
import { useDoctorPatientPrevious, useDoctorPatientRecord } from "../../../hooks/useDoctorPatients";
import { useNow } from "../../../hooks/useNow";
import { clinicDay, isFutureScheduled } from "../../../lib/dashboard";
import { formatFullDate } from "../../../lib/doctor-patients";
import { ageLabel, GENDER_LABELS } from "../../../lib/patients";
import { doctorPaths } from "../../../paths";
import { LauncherPill } from "../../assistant/LauncherPill";
import { PageHeader } from "../../PageHeader";
import { SectionBody, SectionCard, SectionError } from "../../SectionCard";
import { DetailScreenSkeleton } from "../../skeletons/DetailScreenSkeleton";
import { VisitRowsSkeleton } from "../../skeletons/ListRowsSkeleton";
import { PatientRecordsSection } from "./PatientRecordsSection";
import { PatientAiSummary } from "./PatientAiSummary";
import { VisitRows } from "./VisitRows";

/**
 * One patient, for a doctor (plan 38d). The server shows a doctor only patients they care for
 * (visit in the last year or upcoming) and only their own visits with them. The record is reduced
 * to name, date of birth, gender and phone by an allow-list; medical notes, which the server sends
 * to doctors, are dropped before they reach this screen (decision 5). Read-only.
 * Plan 39e: Ask AI opens a read-only summary of this patient, made on the server (see
 * PatientAiSummary). It's the only AI a doctor gets, and only for a real patient they care for.
 */
export function DoctorPatientScreen({ id, askOnOpen = false }: { id: string; askOnOpen?: boolean }) {
  const { patient, upcoming } = useDoctorPatientRecord(id);
  const [page, setPage] = useState(1);
  // The patient Ask AI was opened for; another patient starts closed (no summary without a tap).
  const [askAiFor, setAskAiFor] = useState<string | null>(askOnOpen ? id : null);
  // Drop `ask=1` from the URL once used, so a reload or back-navigation doesn't request another summary.
  useEffect(() => {
    if (askOnOpen) router.setParams({ ask: undefined });
  }, [askOnOpen]);
  const previous = useDoctorPatientPrevious(id, page);
  const now = useNow(30_000);
  const today = clinicDay(now).today;
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const open = (visitId: string) => router.push(doctorPaths.appointment(visitId));
  const back = <Button title="All patients" variant="text" size="md" onPress={() => router.push(doctorPaths.patients)} />;

  if (patient.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="record" avatar="md" label="Loading patient" />
    );
  }
  if (patient.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {patient.error.code === "PATIENT_NOT_FOUND" ? (
          <EmptyState
            icon="users"
            title="Patient not found"
            description="You can open a patient who has a visit with you in the last 12 months, or one coming up."
            action={<Button title="All patients" size="md" onPress={() => router.replace(doctorPaths.patients)} />}
          />
        ) : (
          <Card tone="outline" padding="none">
            <SectionError error={patient.error} onRetry={patient.reload} />
          </Card>
        )}
      </ScrollView>
    );
  }

  const p = patient.data;

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader
        title={p.fullName}
        actions={
          <>
            {/* Always the labelled pill: the compact (icon-only) form is for the top bar, and in this
            header it showed on phones as a bare sparkle that read as decoration, not a button. */}
            {/* Phones stack header actions with no gap (PageHeader); space the pill from Appointments here only. */}
            <View className={phone ? "mb-2" : undefined}>
              <LauncherPill open={askAiFor === p.id} compact={false} onPress={() => setAskAiFor((v) => (v === p.id ? null : p.id))} />
            </View>
            <Button title="Appointments" variant="outline" size="md" onPress={() => router.push(doctorPaths.patientAppointments(p.id))} />
            {back}
          </>
        }
      />

      <Card tone="outline" padding="lg" className="gap-4">
        <View className="flex-row items-center gap-3">
          <Avatar name={p.fullName} seed={p.id} size="md" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label" numberOfLines={2}>
              {p.fullName}
            </Text>
            <Text variant="caption">
              {ageLabel(p.dateOfBirth, today)}
              {p.gender ? ` · ${GENDER_LABELS[p.gender]}` : ""}
            </Text>
          </View>
        </View>
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Field label="Date of birth" value={formatFullDate(p.dateOfBirth)} />
          <Field label="Phone" value={p.phone ?? "Not recorded"} />
        </View>
      </Card>

      {/* Keyed by patient so switching patients never shows the previous patient's summary. */}
      {askAiFor === p.id ? <PatientAiSummary key={p.id} patientId={p.id} onClose={() => setAskAiFor(null)} /> : null}

      <SectionCard title="Upcoming with you" refreshing={upcoming.refreshing}>
        <SectionBody
          section={upcoming}
          isEmpty={(d) => d.appointments.filter((v) => isFutureScheduled(v, now)).length === 0}
          empty={{ icon: "appointment", title: "No upcoming visits", description: "Their next visit with you will appear here." }}
          skeleton={<VisitRowsSkeleton rows={2} label="Loading upcoming visits" />}
        >
          {(d) => <VisitRows rows={d.appointments.filter((v) => isFutureScheduled(v, now))} today={today} onOpen={open} />}
        </SectionBody>
      </SectionCard>

      <SectionCard title="Previous visits with you" subtitle="Newest first" refreshing={previous.refreshing}>
        <SectionBody
          section={previous}
          isEmpty={(d) => d.appointments.length === 0}
          empty={{ icon: "appointment", title: "No previous visits", description: "Earlier visits with you will appear here." }}
          skeleton={<VisitRowsSkeleton label="Loading previous visits" />}
        >
          {(d) => (
            <>
              {/* Today's visits that haven't started are listed under Upcoming, not here. */}
              <VisitRows rows={d.appointments.filter((v) => !isFutureScheduled(v, now))} today={today} onOpen={open} />
              {d.pagination.totalPages > 1 ? (
                <View className="flex-row items-center justify-between gap-3 border-t border-border px-5 py-3">
                  <Button title="Newer" variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((n) => n - 1)} />
                  <Text variant="body-sm" tone="secondary">
                    Page {d.pagination.page} of {d.pagination.totalPages}
                  </Text>
                  <Button
                    title="Older"
                    variant="outline"
                    size="sm"
                    disabled={page >= d.pagination.totalPages}
                    onPress={() => setPage((n) => n + 1)}
                  />
                </View>
              ) : null}
            </>
          )}
        </SectionBody>
      </SectionCard>

      <PatientRecordsSection patientId={p.id} today={today} />
    </ScrollView>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-start justify-between gap-3">
      <Text variant="body-sm" tone="secondary">
        {label}
      </Text>
      <Text variant="body-sm" className="min-w-0 flex-1 text-right font-inter-medium">
        {value}
      </Text>
    </View>
  );
}
