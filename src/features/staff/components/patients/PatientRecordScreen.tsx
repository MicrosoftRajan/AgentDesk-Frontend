import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Button, Card, EmptyState, Icon, keyboardScroll, Text, useToast } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { PatientDetailsForm } from "../../../patients/components/profile/PatientDetailsForm";
import { formatDay } from "../../../patients/lib/clinic-time";
import { BREAKPOINTS, layoutFor } from "../../../patients/lib/layout";
import { changedFields, valuesFromPatient } from "../../../patients/lib/patient-form";
import { updatePatient, type StaffPatient } from "../../api/patients";
import { usePatientRecord, usePatientVisits } from "../../hooks/useStaffPatients";
import { clinicDay } from "../../lib/dashboard";
import { ageLabel, GENDER_LABELS } from "../../lib/patients";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { AppointmentList } from "../AppointmentList";
import { PageHeader } from "../PageHeader";
import { SectionBody, SectionCard, SectionError } from "../SectionCard";
import { DetailScreenSkeleton } from "../skeletons/DetailScreenSkeleton";
import { AppointmentRowsSkeleton } from "../skeletons/ListRowsSkeleton";

/**
 * One patient for admins and receptionists (plan 35c): demographics, contact and visits, plus
 * Edit and Book visit. Medical notes are never shown (they are dropped in api/patients.ts).
 */
export function PatientRecordScreen({ role, id, edit }: { role: FrontDeskRole; id: string; edit: boolean }) {
  const record = usePatientRecord(id);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[960px] gap-6 pb-safe", phone ? "p-4" : "p-8");

  if (record.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="record" label="Loading patient" />
    );
  }
  if (record.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {record.error.code === "PATIENT_NOT_FOUND" ? (
          <EmptyState
            icon="user"
            title="Patient not found"
            action={<Button title="All patients" size="md" onPress={() => router.replace(staffPaths.patients(role))} />}
          />
        ) : (
          <Card tone="outline" padding="none">
            <SectionError error={record.error} onRetry={record.reload} />
          </Card>
        )}
      </ScrollView>
    );
  }

  return edit ? (
    <EditPatient role={role} patient={record.data} pad={pad} onSaved={record.reload} />
  ) : (
    <PatientDetails role={role} patient={record.data} pad={pad} />
  );
}

function PatientDetails({ role, patient: p, pad }: { role: FrontDeskRole; patient: StaffPatient; pad: string }) {
  const { width } = useWindowDimensions();
  const wide = width >= BREAKPOINTS.desktop;
  const today = clinicDay(new Date()).today;
  const [page, setPage] = useState(1);
  const visits = usePatientVisits(p.id, page);

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader
        title="Patient"
        actions={
          <View className="flex-row flex-wrap gap-2">
            <Button title="Book visit" size="md" onPress={() => router.push(staffPaths.bookFor(role, p.id))} />
            <Button title="Edit" variant="outline" size="md" onPress={() => router.push(staffPaths.editPatient(role, p.id))} />
          </View>
        }
      />

      <Card tone="outline" padding="lg" className="gap-5">
        <View className="flex-row items-center gap-4">
          <Avatar name={p.fullName} seed={p.id} size="lg" />
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h4" numberOfLines={2}>
              {p.fullName}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Badge label={`${GENDER_LABELS[p.gender]} · ${ageLabel(p.dateOfBirth, today)}`} />
              <Badge label={p.hasLogin ? "Uses the app" : "Registered at the desk"} tone={p.hasLogin ? "accent" : "neutral"} />
            </View>
          </View>
        </View>
        <View className={cn("gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle", wide && "flex-row flex-wrap")}>
          <Detail icon="phone" label="Phone" value={p.phone} wide={wide} />
          <Detail icon="mail" label="Email" value={p.email ?? "Not given"} wide={wide} />
          <Detail icon="calendar" label="Date of birth" value={formatDay(p.dateOfBirth, today)} wide={wide} />
          <Detail icon="home" label="Address" value={p.address ?? "Not given"} wide={wide} />
          <Detail icon="clock" label="Record created" value={formatDay(p.createdAt.slice(0, 10), today)} wide={wide} />
        </View>
      </Card>

      <SectionCard title="Visits" subtitle="Newest first" refreshing={visits.refreshing}>
        <SectionBody
          section={visits}
          isEmpty={(d) => d.appointments.length === 0}
          empty={{ icon: "appointment", title: "No visits yet", description: "Book the first visit for this patient." }}
          skeleton={<AppointmentRowsSkeleton wide={wide} label="Loading visits" />}
        >
          {(d) => (
            <>
              <AppointmentList
                rows={d.appointments.map((a) => ({ ...a, rescheduledFrom: null, patient: { id: p.id, fullName: p.fullName } }))}
                wide={wide}
                today={today}
                onPress={(a) => router.push(staffPaths.appointment(role, a.id))}
              />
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

      <Button title="All patients" variant="text" className="self-start" onPress={() => router.push(staffPaths.patients(role))} />
    </ScrollView>
  );
}

function Detail({ icon, label, value, wide }: { icon: IconName; label: string; value: string; wide: boolean }) {
  return (
    <View className={cn("flex-row items-start gap-3", wide && "w-[48%]")}>
      <Icon name={icon} tone="secondary" />
      <View className="min-w-0 flex-1">
        <Text variant="caption">{label}</Text>
        <Text variant="body-sm">{value}</Text>
      </View>
    </View>
  );
}

function EditPatient({
  role,
  patient,
  pad,
  onSaved,
}: {
  role: FrontDeskRole;
  patient: StaffPatient;
  pad: string;
  onSaved: () => void;
}) {
  const toast = useToast();
  const original = {
    fullName: patient.fullName,
    phone: patient.phone,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    email: patient.email,
    address: patient.address,
  };
  const back = () => router.replace(staffPaths.patient(role, patient.id));

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={pad} keyboardShouldPersistTaps="handled">
      <PageHeader title="Edit patient" description={patient.fullName} />
      <Card tone="outline" padding="lg">
        <PatientDetailsForm
          initial={valuesFromPatient(original)}
          submitLabel="Save changes"
          secondaryAction={{ label: "Cancel", onPress: back }}
          onSubmit={async (next) => {
            const changes = changedFields(original, next);
            if (Object.keys(changes).length > 0) {
              await updatePatient(patient.id, changes);
              toast({ message: "Patient updated", tone: "success" });
              onSaved();
            }
            back();
          }}
        />
      </Card>
    </ScrollView>
  );
}
