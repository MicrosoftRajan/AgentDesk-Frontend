import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Avatar, Button, Card, EmptyState, Icon, keyboardScroll, Modal, Text, useToast } from "@/shared/components/ui";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import { isChangeable } from "../../../../appointments/lib/booking";
import { formatDay, formatTime } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { setVisitStatus } from "../../../api/visit-status";
import type { StaffAppointmentView } from "../../../api/types";
import { useLeaveGuard } from "../../../hooks/useLeaveGuard";
import { useNow } from "../../../hooks/useNow";
import { useStaffAppointment } from "../../../hooks/useStaffAppointments";
import { clinicDay } from "../../../lib/dashboard";
import { consultationPhase, draftDirty, notesDirty, type NotesDraft, type PrescriptionDraft } from "../../../lib/prescriptions";
import { VISIT_ACTION_DONE, VISIT_ACTION_LABELS, visitActions, type VisitTarget } from "../../../lib/visit-status";
import { doctorPaths } from "../../../paths";
import { PageHeader } from "../../PageHeader";
import { SectionError } from "../../SectionCard";
import { DetailScreenSkeleton } from "../../skeletons/DetailScreenSkeleton";
import { ChangeRequestStatusBadge } from "../../change-requests/ChangeRequestParts";
import { StatusBadge } from "../../StatusBadge";
import { CantAttendDialog } from "./CantAttendDialog";
import { ConsultationPanel } from "./ConsultationPanel";

/**
 * One of the doctor's own appointments (plan 38c). Shows patient name, time, status and reason; no
 * phone number. Refreshes live. Plan 39a: the doctor can start the consultation, mark it
 * completed, or mark a no-show (today's visits; the server checks every move). Cancel and
 * Reschedule stay with the front desk.
 *
 * Plan 48c: once the consultation has started, the Medical record and Prescription cards open below
 * (ConsultationPanel). The drafts live here, in memory only, so reloading the appointment never wipes
 * them, and leaving the screen or completing the visit with unsaved changes asks first.
 */
export function DoctorAppointmentScreen({ id }: { id: string }) {
  const appointment = useStaffAppointment(id);
  const now = useNow(30_000);
  const today = clinicDay(now).today;
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const [draft, setDraft] = useState<PrescriptionDraft>(null);
  const [notesDraft, setNotesDraft] = useState<NotesDraft>(null);
  // A different visit starts with no draft (reset while rendering, plan 77).
  const [prevId, setPrevId] = useState(id);
  if (id !== prevId) {
    setPrevId(id);
    setDraft(null);
    setNotesDraft(null);
  }
  const dirty = draftDirty(draft) || notesDirty(notesDraft);
  const guard = useLeaveGuard(dirty);
  const discardDrafts = () => {
    setDraft(null);
    setNotesDraft(null);
  };
  const back = (
    <Button title="All appointments" variant="text" size="md" onPress={() => guard.confirmLeave(() => router.push(doctorPaths.appointments()))} />
  );
  const leaveDialog = (
    <Modal
      visible={guard.pending}
      onClose={guard.stay}
      title="Leave without saving?"
      description="Your prescription or medical notes have changes that aren't saved. If you leave, they're lost."
      dismissible={false}
      actions={
        <>
          <Button title="Keep editing" variant="text" size="md" onPress={guard.stay} />
          <Button
            title="Leave without saving"
            variant="destructive"
            size="md"
            onPress={() => {
              discardDrafts();
              guard.leave();
            }}
          />
        </>
      }
    />
  );

  if (appointment.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="appointment" label="Loading visit" />
    );
  }
  if (appointment.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {appointment.error.code === "APPOINTMENT_NOT_FOUND" ? (
          <EmptyState
            icon="appointment"
            title="Appointment not found"
            description="It isn't one of your appointments, or it was removed."
            action={<Button title="All appointments" size="md" onPress={() => router.replace(doctorPaths.appointments())} />}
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
  const phase = consultationPhase(a, today);

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={pad}>
      <PageHeader title="Appointment" actions={back} />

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
          <Line icon="calendar" text={formatDay(a.date, today)} strong />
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
            onPress={() => guard.confirmLeave(() => router.push(doctorPaths.appointment(a.rescheduledFrom!)))}
          />
        ) : null}
      </Card>

      <VisitActions appointment={a} now={now} onChanged={appointment.reload} unsaved={dirty} onDiscard={discardDrafts} />

      <AttendanceCard appointment={a} now={now} onChanged={appointment.reload} onOpen={(to) => guard.confirmLeave(() => router.push(to))} />

      {phase !== "hidden" && a.patient ? (
        <ConsultationPanel
          key={a.id}
          appointmentId={a.id}
          patientId={a.patient.id}
          today={today}
          draft={draft}
          onDraftChange={setDraft}
          notesDraft={notesDraft}
          onNotesDraftChange={setNotesDraft}
          onConfirmLeave={guard.confirmLeave}
        />
      ) : null}

      <View className="flex-row items-start gap-3">
        <Icon name="info" tone="secondary" />
        <Text variant="body-sm" tone="secondary" className="flex-1">
          To cancel or move this appointment, ask the front desk. Changes they make appear here right away.
        </Text>
      </View>
      {leaveDialog}
    </ScrollView>
  );
}

/* Plan 55c: "Can't attend this visit" opens a change request for the admin. While one is open, its
status shows here instead. The doctor never changes the visit's doctor or time themselves. */
function AttendanceCard({
  appointment,
  now,
  onChanged,
  onOpen,
}: {
  appointment: StaffAppointmentView;
  now: Date;
  onChanged: () => void;
  onOpen: (to: ReturnType<typeof doctorPaths.request>) => void;
}) {
  const [asking, setAsking] = useState(false);
  const pending = appointment.pendingChange ?? null;
  if (!pending && !isChangeable(appointment, now)) return null;

  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="label">Availability</Text>
          <Text variant="body-sm" tone="secondary">
            {pending
              ? "You told the clinic you can't attend. The visit stays as it is until the patient accepts a new doctor or time."
              : "If you can't attend, tell the clinic. An admin proposes another doctor or time to the patient."}
          </Text>
        </View>
        {pending ? <ChangeRequestStatusBadge status={pending.status} /> : null}
      </View>
      <View className="flex-row flex-wrap gap-3">
        {pending ? (
          <Button title="View request" variant="outline" size="md" onPress={() => onOpen(doctorPaths.request(pending.requestId))} />
        ) : (
          <Button title="Can't attend this visit" variant="outline" size="md" onPress={() => setAsking(true)} />
        )}
      </View>
      <CantAttendDialog
        appointmentId={appointment.id}
        visible={asking}
        onClose={() => setAsking(false)}
        onSent={() => {
          setAsking(false);
          onChanged();
        }}
      />
    </Card>
  );
}

/* Plan 39a. Completing and marking a no-show ask first: neither can be undone in the app. */
const CONFIRM: Partial<Record<VisitTarget, { title: string; body: string; action: string }>> = {
  completed: { title: "Mark this visit completed?", body: "The visit is closed and can't be reopened in the app.", action: "Mark completed" },
  no_show: { title: "Mark as no-show?", body: "Use this when the patient didn't come. It can't be undone in the app.", action: "Mark as no-show" },
};

/* Plan 48c: completing with an unsaved prescription or notes draft warns first, instead of the usual question. */
const UNSAVED_COMPLETE = {
  title: "Complete without saving?",
  body: "Your prescription or medical notes have changes that aren't saved. Save them first, or complete the visit and lose those changes.",
  action: "Complete without saving",
};

function VisitActions({
  appointment,
  now,
  onChanged,
  unsaved,
  onDiscard,
}: {
  appointment: StaffAppointmentView;
  now: Date;
  onChanged: () => void;
  unsaved: boolean;
  onDiscard: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<VisitTarget | null>(null);
  const [asking, setAsking] = useState<VisitTarget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const actions = visitActions(appointment, now);

  const run = async (target: VisitTarget) => {
    if (target === "completed" && unsaved) onDiscard();
    setAsking(null);
    setBusy(target);
    setError(null);
    try {
      await setVisitStatus(appointment.id, target);
      toast({ message: VISIT_ACTION_DONE[target], tone: "success" });
      onChanged();
    } catch (e) {
      // The server's refusal says why (e.g. "Start the consultation before marking it completed").
      // No reload here: reloading swaps the screen for its loading state, which unmounted this card
      // and wiped the message, so a failed Start looked like "nothing happened". Live events still
      // refresh the visit if it changed elsewhere.
      setError(e instanceof ApiError ? e.message : "Couldn't save the change. Try again.");
    } finally {
      setBusy(null);
    }
  };

  if (actions.length === 0 && !error) return null;
  const confirm = asking ? (asking === "completed" && unsaved ? UNSAVED_COMPLETE : CONFIRM[asking]) : undefined;

  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="gap-1">
        <Text variant="label">Visit</Text>
        <Text variant="body-sm" tone="secondary">
          {appointment.status === "in_consultation"
            ? "The consultation is in progress. Mark it completed when you're done."
            : "Start the consultation when the patient is with you."}
        </Text>
      </View>
      {error ? (
        <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
          <Icon name="alert" tone="danger" />
          <Text variant="body-sm" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}
      <View className="flex-row flex-wrap gap-3">
        {actions.map((target) => (
          <Button
            key={target}
            title={busy === target ? "Saving…" : VISIT_ACTION_LABELS[target]}
            variant={target === "no_show" ? "outline" : "primary"}
            size="md"
            disabled={busy !== null}
            onPress={() => (CONFIRM[target] ? setAsking(target) : void run(target))}
          />
        ))}
      </View>
      <Modal
        visible={confirm !== undefined}
        onClose={() => setAsking(null)}
        title={confirm?.title ?? ""}
        description={confirm?.body}
        dismissible={false}
        actions={
          <>
            <Button title="Not now" variant="text" size="md" onPress={() => setAsking(null)} />
            <Button title={confirm?.action ?? ""} size="md" onPress={() => asking && void run(asking)} />
          </>
        }
      />
    </Card>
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
