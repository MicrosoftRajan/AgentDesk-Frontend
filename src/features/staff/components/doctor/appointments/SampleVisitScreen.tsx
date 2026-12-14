import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Avatar, Badge, Button, Card, EmptyState, Icon, keyboardScroll, Modal, Text, useToast } from "@/shared/components/ui";
import type { Remote } from "@/shared/hooks/useRemoteData";
import type { IconName } from "@/shared/icons/paths";
import { cn } from "@/shared/lib/cn";

import type { Availability } from "../../../../appointments/api/appointments";
import { DateStrip } from "../../../../appointments/components/DateStrip";
import { SlotPicker } from "../../../../appointments/components/SlotPicker";
import { bookingDates, MAX_DAYS_AHEAD } from "../../../../appointments/lib/booking";
import { clinicNow, formatDay, formatTime, formatVisit } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { doctorDemo } from "../../../demo";
import type { Refusal } from "../../../demo/rules";
import { useDoctorDemoState, sampleSelfDoctorId } from "../../../hooks/useDoctorDemo";
import { useLeaveGuard } from "../../../hooks/useLeaveGuard";
import { useNow } from "../../../hooks/useNow";
import { canChangeSample } from "../../../lib/doctor-appointments";
import { consultationPhase, draftDirty, type PrescriptionDraft } from "../../../lib/prescriptions";
import { VISIT_ACTION_DONE, VISIT_ACTION_LABELS, visitActions } from "../../../lib/visit-status";
import { rescheduleSlots } from "../../../lib/requests";
import { doctorPaths } from "../../../paths";
import { PageHeader } from "../../PageHeader";
import { StatusBadge } from "../../StatusBadge";
import type { SampleConsultation as SampleConsultationComponent } from "./SampleConsultation";
import { SampleVisitsBanner } from "./SampleVisitsBanner";

const DAYS_SHOWN = 14;

/* Plan 48c (Q4): the sample consultation cards, loaded only behind the literal demo guard so
production builds never bundle them or their sample texts. */
const SampleConsultation: typeof SampleConsultationComponent | null =
  __DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("./SampleConsultation") as typeof import("./SampleConsultation")).SampleConsultation
    : null;

/**
 * Demo mode only (plan 38c, decision 1): one sample visit of the sample doctor. Cancel and
 * Reschedule change only this in-memory sample store; nothing is sent to the server. Each action
 * asks for confirmation, and the store checks the rules again (own visit, scheduled, not started,
 * free slot). The toast appears only after the store accepted the change.
 */
export function SampleVisitScreen({ id, reschedule }: { id: string; reschedule: boolean }) {
  const state = useDoctorDemoState();
  const now = useNow(30_000);
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const [cancelling, setCancelling] = useState(false);
  const [count, setCount] = useState(DAYS_SHOWN);
  const [date, setDate] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [confirmMove, setConfirmMove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Plan 48c (Q4): the sample consultation's draft, in memory only, with the same unsaved-changes checks as a real visit.
  const [draft, setDraft] = useState<PrescriptionDraft>(null);
  const [completing, setCompleting] = useState(false);
  const dirty = draftDirty(draft);
  const guard = useLeaveGuard(dirty);

  const visit = state?.visits.find((v) => v.id === id && v.doctorId === sampleSelfDoctorId(state)) ?? null;
  if (!(__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1") || !state || !visit) {
    return (
      <ScrollView contentContainerClassName={pad}>
        <EmptyState
          icon="appointment"
          title="Sample visit not found"
          description="Sample visits exist only in development demo mode, and reset when the app reloads."
          action={<Button title="All appointments" size="md" onPress={() => router.replace(doctorPaths.appointments())} />}
        />
      </ScrollView>
    );
  }

  const today = clinicNow(now).date;
  const patientName = state.patients.find((p) => p.id === visit.patientId)?.fullName ?? "Sample patient";
  const changeable = canChangeSample(visit, now);
  const fail = (r: Refusal) => {
    const alts = (r.alternatives ?? []).map((s) => formatTime(s.startTime));
    setError(alts.length > 0 ? `${r.message} Free nearby: ${alts.join(", ")}.` : r.message);
  };

  const cancel = () => {
    setCancelling(false);
    const store = doctorDemo();
    if (!store) return;
    const result = store.doctorCancel(visit.id, sampleSelfDoctorId(state));
    if (result.ok) {
      setError(null);
      toast({ message: "Sample visit cancelled", tone: "success" });
    } else fail(result);
  };

  if (reschedule) {
    if (!changeable) {
      return (
        <ScrollView contentContainerClassName={pad}>
          <EmptyState
            icon="appointment"
            title="This sample visit can't be moved"
            description="Only a scheduled visit that hasn't started can be rescheduled."
            action={<Button title="View sample visit" size="md" onPress={() => router.replace(doctorPaths.sampleVisit(id))} />}
          />
        </ScrollView>
      );
    }
    const day = date ?? today;
    const slots = rescheduleSlots(state, visit, day, now);
    const availability: Remote<Availability> = {
      status: "ready",
      data: { doctorId: visit.doctorId, date: day, timezone: "Asia/Kolkata", slots },
      error: null,
      reload: () => {},
      refresh: () => {},
      refreshing: false,
    };
    const pickedFree = startTime !== null && slots.some((s) => s.startTime === startTime);
    const move = () => {
      setConfirmMove(false);
      const store = doctorDemo();
      if (!store || !startTime) return;
      const result = store.doctorReschedule(visit.id, sampleSelfDoctorId(state), day, startTime);
      if (result.ok) {
        toast({ message: "Sample visit moved", tone: "success" });
        router.replace(doctorPaths.sampleVisit(result.visit.id));
      } else {
        fail(result);
        if (result.code === "SLOT_NOT_AVAILABLE") setStartTime(null);
      }
    };

    return (
      <ScrollView className="flex-1" contentContainerClassName={pad}>
        <PageHeader
          title="Reschedule sample visit"
          description={`${patientName} · now ${formatVisit(visit.date, visit.startTime, today)}`}
          actions={<Button title="Back" variant="text" size="md" onPress={() => router.replace(doctorPaths.sampleVisit(id))} />}
        />
        <SampleVisitsBanner />
        <ErrorNote message={error} />
        <Card tone="outline" padding="lg" className="gap-4">
          <DateStrip
            dates={bookingDates(today, count)}
            selected={day}
            today={today}
            onSelect={(d) => {
              setDate(d);
              setStartTime(null);
              setError(null);
            }}
            onMore={count <= MAX_DAYS_AHEAD ? () => setCount((c) => c + DAYS_SHOWN) : undefined}
          />
          <SlotPicker availability={availability} selected={pickedFree ? startTime : null} onPick={(s) => setStartTime(s.startTime.slice(0, 5))} />
          <Text variant="caption">Only free sample times are shown, in India time. Sundays are closed.</Text>
          <Button title="Move sample visit" size="md" className="self-start" disabled={!pickedFree} onPress={() => setConfirmMove(true)} />
        </Card>
        <Modal
          visible={confirmMove}
          onClose={() => setConfirmMove(false)}
          title="Move this sample visit?"
          description={`${patientName}: from ${formatVisit(visit.date, visit.startTime, today)} to ${startTime ? formatVisit(day, startTime, today) : ""}. Only sample data changes.`}
          dismissible={false}
          actions={
            <>
              <Button title="Keep current time" variant="text" size="md" onPress={() => setConfirmMove(false)} />
              <Button title="Move" size="md" onPress={move} />
            </>
          }
        />
      </ScrollView>
    );
  }

  const phase = consultationPhase(visit, today);
  const consultActions = visitActions(visit, now).filter((t) => t !== "no_show");
  const setStatus = (target: "in_consultation" | "completed") => {
    setCompleting(false);
    const store = doctorDemo();
    if (!store) return;
    if (target === "completed") setDraft(null);
    const result = store.doctorSetStatus(visit.id, sampleSelfDoctorId(state), target);
    if (result.ok) {
      setError(null);
      toast({ message: `${VISIT_ACTION_DONE[target]}: sample only`, tone: "success" });
    } else fail(result);
  };

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={pad}>
      <PageHeader
        title="Sample visit"
        actions={
          <Button title="All appointments" variant="text" size="md" onPress={() => guard.confirmLeave(() => router.push(doctorPaths.appointments()))} />
        }
      />
      <SampleVisitsBanner />
      <ErrorNote message={error} />

      <Card tone="outline" padding="lg" className="gap-5">
        <View className="flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <Avatar name={patientName} seed={visit.patientId} size="md" />
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="caption">Patient</Text>
              <Text variant="h4" numberOfLines={2}>
                {patientName}
              </Text>
            </View>
          </View>
          <View className="items-end gap-1.5">
            <StatusBadge status={visit.status} />
            <Badge label="Sample" tone="neutral" />
          </View>
        </View>
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <Line icon="calendar" text={formatDay(visit.date, today)} strong />
          <Line icon="clock" text={`${formatTime(visit.startTime)} – ${formatTime(visit.endTime)} · India time`} />
          {visit.reason ? <Line icon="chat" text={visit.reason} /> : null}
          {visit.status === "rescheduled" ? <Line icon="calendar-sync" text="This sample visit was moved to a new time." /> : null}
        </View>
        {visit.rescheduledFrom ? (
          <Button
            title="Open the earlier sample visit"
            variant="text"
            size="sm"
            className="self-start"
            onPress={() => guard.confirmLeave(() => router.push(doctorPaths.sampleVisit(visit.rescheduledFrom!)))}
          />
        ) : null}
      </Card>

      {consultActions.length > 0 ? (
        <Card tone="outline" padding="lg" className="gap-4">
          <View className="gap-1">
            <Text variant="label">Sample consultation</Text>
            <Text variant="body-sm" tone="secondary">
              {visit.status === "in_consultation"
                ? "The sample consultation is in progress. Mark it completed when you're done."
                : "Start the sample consultation to open the medical record and prescription."}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-3">
            {consultActions.map((target) => (
              <Button
                key={target}
                title={VISIT_ACTION_LABELS[target]}
                size="md"
                onPress={() => (target === "completed" ? setCompleting(true) : setStatus("in_consultation"))}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {phase !== "hidden" && SampleConsultation ? (
        <SampleConsultation
          state={state}
          visit={visit}
          today={today}
          draft={draft}
          onDraftChange={setDraft}
          onOpenVisit={(vid) => guard.confirmLeave(() => router.push(doctorPaths.sampleVisit(vid)))}
        />
      ) : null}

      {changeable ? (
        <View className={cn("gap-3", phone ? "" : "flex-row")}>
          <Button title="Reschedule" variant="outline" size="md" onPress={() => router.push(doctorPaths.sampleReschedule(visit.id))} />
          <Button title="Cancel sample visit" variant="text-danger" size="md" onPress={() => setCancelling(true)} />
        </View>
      ) : (
        <Text variant="body-sm" tone="secondary">
          Only a scheduled visit that hasn&apos;t started can be changed.
        </Text>
      )}

      <Modal
        visible={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this sample visit?"
        description={`${patientName}, ${formatVisit(visit.date, visit.startTime, today)}. Only sample data changes.`}
        dismissible={false}
        actions={
          <>
            <Button title="Keep visit" variant="text" size="md" onPress={() => setCancelling(false)} />
            <Button title="Cancel visit" variant="destructive" size="md" onPress={cancel} />
          </>
        }
      />
      <Modal
        visible={completing}
        onClose={() => setCompleting(false)}
        title={dirty ? "Complete without saving?" : "Mark this sample visit completed?"}
        description={
          dirty
            ? "Your sample prescription has changes that aren't saved. Save them first, or complete the visit and lose those changes."
            : "Only sample data changes."
        }
        dismissible={false}
        actions={
          <>
            <Button title={dirty ? "Keep editing" : "Not now"} variant="text" size="md" onPress={() => setCompleting(false)} />
            <Button title={dirty ? "Complete without saving" : "Mark completed"} size="md" onPress={() => setStatus("completed")} />
          </>
        }
      />
      <Modal
        visible={guard.pending}
        onClose={guard.stay}
        title="Leave without saving?"
        description="Your sample prescription has changes that aren't saved. If you leave, they're lost."
        dismissible={false}
        actions={
          <>
            <Button title="Keep editing" variant="text" size="md" onPress={guard.stay} />
            <Button
              title="Leave without saving"
              variant="destructive"
              size="md"
              onPress={() => {
                setDraft(null);
                guard.leave();
              }}
            />
          </>
        }
      />
    </ScrollView>
  );
}

function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
      <Icon name="alert" tone="danger" />
      <Text variant="body-sm" className="flex-1">
        {message}
      </Text>
    </View>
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
