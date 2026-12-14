import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";

import { Avatar, Badge, Button, EmptyState, Icon, Text, useToast, type BadgeTone } from "@/shared/components/ui";
import { MedicineRowsSkeleton, VisitDetailsSkeleton } from "@/features/patients/components/skeletons/PatientSkeletons";

import { SectionError } from "@/features/patients/components/dashboard/SectionError";
import { DemoClinicBanner } from "@/features/patients/components/SampleDataBanner";
import { MedicineRows } from "@/features/patients/components/prescriptions/PrescriptionCard";
import { demoText } from "@/features/patients/fixtures";
import { useVisitPrescription } from "@/features/patients/hooks/usePrescriptions";
import { clinicNow, formatDay, formatTime } from "@/features/patients/lib/clinic-time";
import { savedLabel, showsPrescription } from "@/features/patients/lib/prescriptions";

import { rescheduleAppointment, type AppointmentStatus } from "../api/appointments";
import { useAppointment } from "../hooks/useAppointments";
import { isChangeable, STATUS_LABEL } from "../lib/booking";
import { CancelAppointmentDialog } from "./CancelAppointmentDialog";
import { ProposalCard } from "./ProposalCard";
import { SlotBooking } from "./SlotBooking";

const TONE: Record<AppointmentStatus, BadgeTone> = {
  scheduled: "accent",
  in_consultation: "info",
  completed: "success",
  cancelled: "danger",
  no_show: "warning",
  rescheduled: "info",
};

/** One of the patient's visits. Reschedule and Cancel appear only while the server would allow them. */
export function AppointmentDetailsScreen({ id, reschedule }: { id: string; reschedule: boolean }) {
  const appointment = useAppointment(id);
  const toast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const now = new Date();
  const today = clinicNow(now).date;

  if (appointment.status === "loading") {
    return <VisitDetailsSkeleton />;
  }
  if (appointment.status === "error") {
    return (
      <ScrollView contentContainerClassName="mx-auto w-full max-w-[760px] px-5 py-8">
        {appointment.error.code === "APPOINTMENT_NOT_FOUND" ? (
          <EmptyState icon="appointment" title="Visit not found" description="It may belong to another account or no longer exist." />
        ) : (
          <SectionError error={appointment.error} onRetry={appointment.reload} />
        )}
      </ScrollView>
    );
  }

  const a = appointment.data;
  const changeable = isChangeable(a, now);

  if (reschedule) {
    if (!changeable) {
      return (
        <ScrollView contentContainerClassName="mx-auto w-full max-w-[760px] gap-4 px-5 py-8">
          <EmptyState
            icon="appointment"
            title="This visit can't be moved"
            description="Only an upcoming scheduled visit can be rescheduled."
            action={<Button title="View visit" size="md" onPress={() => router.replace({ pathname: "/patient/appointments/[id]", params: { id } })} />}
          />
        </ScrollView>
      );
    }
    return (
      <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-[760px] gap-8 px-5 py-8">
        <DemoClinicBanner />
        <View className="gap-1">
          <Text variant="h3" accessibilityRole="header">
            Reschedule
          </Text>
          <Text variant="body" tone="secondary">
            {`${a.doctor.fullName} · now ${formatDay(a.date, today)} at ${formatTime(a.startTime)}`}
          </Text>
        </View>
        <SlotBooking
          mode="reschedule"
          doctor={a.doctor}
          from={{ date: a.date, startTime: a.startTime }}
          initialDate={a.date}
          submit={(input) => rescheduleAppointment(a.id, { date: input.date, startTime: input.startTime })}
          onDone={(saved) => {
            toast({ message: demoText("Visit moved", "rescheduled"), tone: "success" });
            router.replace({ pathname: "/patient/appointments/[id]", params: { id: saved.id } });
          }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName="mx-auto w-full max-w-[760px] gap-6 px-5 py-8">
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="h3" accessibilityRole="header">
          Visit details
        </Text>
        <Badge label={STATUS_LABEL[a.status]} tone={TONE[a.status]} />
      </View>
      <DemoClinicBanner />

      {/* Plan 55c: the clinic's proposed change, only while it waits for this patient's answer. */}
      {a.status === "scheduled" && a.pendingChange?.proposed ? (
        <ProposalCard
          appointment={a}
          change={{ ...a.pendingChange, proposed: a.pendingChange.proposed }}
          today={today}
          onChanged={appointment.refresh}
        />
      ) : null}

      <View className="gap-5 rounded-xl border border-border bg-surface p-5 native:corner-squircle">
        <View className="flex-row items-center gap-4">
          <Avatar name={a.doctor.fullName} size="md" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="h4">{a.doctor.fullName}</Text>
            <Text variant="body-sm" tone="secondary">
              {a.doctor.specialization}
            </Text>
          </View>
        </View>
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Line icon="calendar" text={formatDay(a.date, today)} strong />
          <Line icon="clock" text={`${formatTime(a.startTime)} – ${formatTime(a.endTime)} · India time`} />
          {a.reason ? <Line icon="chat" text={a.reason} /> : null}
          {a.rescheduledFrom ? <Line icon="calendar-sync" text="Moved from an earlier time" /> : null}
          {a.status === "rescheduled" ? <Line icon="calendar-sync" text="This visit was moved to a new time" /> : null}
        </View>
      </View>

      {/* Plan 48d: never in demo mode, so sample visit IDs never reach the real prescriptions API. Literal
      guard (same as DemoClinicBanner), so production builds keep only the real branch. */}
      {showsPrescription(a.status) && !(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") ? (
        <VisitPrescription appointmentId={a.id} today={today} />
      ) : null}

      {changeable ? (
        <View className="flex-row flex-wrap gap-3">
          <Button
            title="Reschedule"
            variant="outline"
            onPress={() => router.push({ pathname: "/patient/appointments/[id]", params: { id: a.id, action: "reschedule" } })}
          />
          <Button title="Cancel visit" variant="text-danger" onPress={() => setCancelling(true)} />
        </View>
      ) : null}
      <Button title="All visits" variant="text" className="self-start" onPress={() => router.push("/patient/appointments")} />

      <CancelAppointmentDialog
        appointment={cancelling ? a : null}
        today={today}
        onClose={() => setCancelling(false)}
        onCancelled={appointment.refresh}
      />
    </ScrollView>
  );
}

/* Plan 48d: the visit's saved prescription (the patient's own visit only; the server checks). Updates
live when the doctor saves. Nothing is shown until the doctor explicitly saves. */
function VisitPrescription({ appointmentId, today }: { appointmentId: string; today: string }) {
  const prescription = useVisitPrescription(appointmentId);
  return (
    <View className="gap-4 rounded-xl border border-border bg-surface p-5 native:corner-squircle">
      <View className="gap-1">
        <Text variant="label">Prescription</Text>
        {prescription.status === "ready" && prescription.data ? (
          <Text variant="caption">{`${prescription.data.doctor.fullName} · ${savedLabel(prescription.data.savedAt, today)}`}</Text>
        ) : null}
      </View>
      {prescription.status === "loading" ? (
        <MedicineRowsSkeleton />
      ) : prescription.status === "error" ? (
        <SectionError error={prescription.error} onRetry={prescription.reload} />
      ) : prescription.data === null ? (
        <Text variant="body-sm" tone="secondary">
          Your doctor hasn&apos;t saved a prescription for this visit.
        </Text>
      ) : (
        <MedicineRows medicines={prescription.data.medicines} />
      )}
    </View>
  );
}

function Line({ icon, text, strong }: { icon: "calendar" | "clock" | "chat" | "calendar-sync"; text: string; strong?: boolean }) {
  return (
    <View className="flex-row items-start gap-3">
      <Icon name={icon} tone={strong ? "accent" : "secondary"} />
      <Text variant={strong ? "label" : "body-sm"} tone={strong ? "default" : "secondary"} className="flex-1">
        {text}
      </Text>
    </View>
  );
}

