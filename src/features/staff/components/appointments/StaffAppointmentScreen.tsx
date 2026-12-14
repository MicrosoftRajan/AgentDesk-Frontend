import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Button, Card, EmptyState, Icon, Text, useToast } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { CancelAppointmentDialog } from "../../../appointments/components/CancelAppointmentDialog";
import { SlotBooking } from "../../../appointments/components/SlotBooking";
import { isChangeable } from "../../../appointments/lib/booking";
import { formatDay, formatTime } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { cancelStaff, getStaffAvailability, rescheduleStaff } from "../../api/appointments";
import { useNow } from "../../hooks/useNow";
import { useStaffAppointment } from "../../hooks/useStaffAppointments";
import { clinicDay } from "../../lib/dashboard";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionError } from "../SectionCard";
import { DetailScreenSkeleton } from "../skeletons/DetailScreenSkeleton";
import { StatusBadge } from "../StatusBadge";

/**
 * One appointment for admins and receptionists (plan 35b). Reschedule and Cancel appear only
 * while the server would allow them (scheduled and not started, clinic time); the server checks again.
 * No change history is shown: the API does not serve action_history yet.
 */
export function StaffAppointmentScreen({ role, id, reschedule }: { role: FrontDeskRole; id: string; reschedule: boolean }) {
  const appointment = useStaffAppointment(id);
  const toast = useToast();
  const now = useNow(30_000);
  const today = clinicDay(now).today;
  const [cancelling, setCancelling] = useState(false);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");

  if (appointment.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="appointment" label="Loading appointment" />
    );
  }
  if (appointment.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {appointment.error.code === "APPOINTMENT_NOT_FOUND" ? (
          <EmptyState
            icon="appointment"
            title="Appointment not found"
            description="It may have been removed."
            action={<Button title="All appointments" size="md" onPress={() => router.replace(staffPaths.appointments(role))} />}
          />
        ) : (
          <Card tone="outline" padding="none">
            <SectionError error={appointment.error} onRetry={appointment.reload} />
          </Card>
        )}
      </ScrollView>
    );
  }

  const a = appointment.data;
  const patientName = a.patient?.fullName ?? "Patient";
  const changeable = isChangeable(a, now);

  if (reschedule) {
    if (!changeable) {
      return (
        <ScrollView contentContainerClassName={pad}>
          <EmptyState
            icon="appointment"
            title="This appointment can't be moved"
            description="Only a scheduled appointment that hasn't started can be rescheduled."
            action={<Button title="View appointment" size="md" onPress={() => router.replace(staffPaths.appointment(role, id))} />}
          />
        </ScrollView>
      );
    }
    return (
      <ScrollView className="flex-1" contentContainerClassName={pad}>
        <PageHeader
          title="Reschedule"
          description={`${patientName} with ${a.doctor.fullName} · now ${formatDay(a.date, today)} at ${formatTime(a.startTime)}`}
          actions={<Button title="Back" variant="text" size="md" onPress={() => router.replace(staffPaths.appointment(role, id))} />}
        />
        <SlotBooking
          mode="reschedule"
          audience="staff"
          patientName={patientName}
          doctor={a.doctor}
          from={{ date: a.date, startTime: a.startTime }}
          initialDate={a.date}
          loadAvailability={getStaffAvailability}
          submit={(input) => rescheduleStaff(a.id, { date: input.date, startTime: input.startTime })}
          onDone={(saved) => {
            toast({ message: "Appointment moved", tone: "success" });
            router.replace(staffPaths.appointment(role, saved.id));
          }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader
        title="Appointment"
        actions={<Button title="All appointments" variant="text" size="md" onPress={() => router.push(staffPaths.appointments(role))} />}
      />

      <Card tone="outline" padding="lg" className="gap-5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <Avatar name={patientName} seed={a.patient?.id} size="md" />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="caption">Patient</Text>
              <Text variant="h4" numberOfLines={2}>
                {patientName}
              </Text>
            </View>
          </View>
          <StatusBadge status={a.status} />
        </View>

        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Line icon="stethoscope" text={`${a.doctor.fullName} · ${a.doctor.specialization}`} strong />
          <Line icon="calendar" text={formatDay(a.date, today)} />
          <Line icon="clock" text={`${formatTime(a.startTime)} – ${formatTime(a.endTime)} · India time`} />
          {a.reason ? <Line icon="chat" text={a.reason} /> : null}
          {a.status === "rescheduled" ? <Line icon="calendar-sync" text="This appointment was moved to a new time." /> : null}
        </View>

        {a.rescheduledFrom ? (
          <Button
            title="Open the earlier appointment"
            variant="text"
            size="sm"
            className="self-start"
            onPress={() => router.push(staffPaths.appointment(role, a.rescheduledFrom!))}
          />
        ) : null}
      </Card>

      {changeable ? (
        <View className={cn("gap-3", phone ? "" : "flex-row")}>
          <Button title="Reschedule" variant="outline" size="md" onPress={() => router.push(staffPaths.reschedule(role, a.id))} />
          <Button title="Cancel appointment" variant="text-danger" size="md" onPress={() => setCancelling(true)} />
        </View>
      ) : (
        <Text variant="body-sm" tone="secondary">
          Only a scheduled appointment that hasn&apos;t started can be changed.
        </Text>
      )}

      <CancelAppointmentDialog
        appointment={cancelling ? a : null}
        today={today}
        patientName={patientName}
        cancel={cancelStaff}
        onClose={() => setCancelling(false)}
        onCancelled={appointment.reload}
      />
    </ScrollView>
  );
}

function Line({ icon, text, strong }: { icon: IconName; text: string; strong?: boolean }) {
  return (
    <View className="flex-row items-start gap-3">
      <Icon name={icon} tone={strong ? "accent" : "secondary"} />
      <Text variant={strong ? "label" : "body-sm"} tone={strong ? "default" : "secondary"} className="flex-1">
        {text}
      </Text>
    </View>
  );
}
