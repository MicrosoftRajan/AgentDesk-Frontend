import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Button, Card, Chip, EmptyState, Icon, keyboardScroll, Modal, Text, Textarea, useToast } from "@/shared/components/ui";
import type { Remote } from "@/shared/hooks/useRemoteData";
import { cn } from "@/shared/lib/cn";

import type { Availability } from "../../../appointments/api/appointments";
import { DateStrip } from "../../../appointments/components/DateStrip";
import { SlotPicker } from "../../../appointments/components/SlotPicker";
import { bookingDates, MAX_DAYS_AHEAD } from "../../../appointments/lib/booking";
import { clinicNow, formatVisit } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { staffDemo } from "../../demo";
import type { RequestKind } from "../../demo/types";
import { useNow } from "../../hooks/useNow";
import { useActor, useStaffDemoState } from "../../hooks/useStaffDemo";
import { refusalMessage } from "../../lib/approvals";
import { eligibleVisits, REASON_MAX, requestSummary, rescheduleSlots } from "../../lib/requests";
import { staffPaths } from "../../paths";
import { ApprovalsUnavailable } from "../approvals/ApprovalsView";
import { SampleApprovalsBanner } from "../approvals/SampleApprovalsBanner";
import { PageHeader } from "../PageHeader";
import { VisitPicker } from "./VisitPicker";

/* Receptionist: new request (plan 36c). Development demo mode only (sample data).
1. Pick an eligible sample visit.
2. Choose: cancel it, or move it to a free sample time.
3. Add an optional reason, then confirm.
Sending creates a pending request in the shared store, which checks every rule again (duplicates,
free slot, window, expiry). The screen never says the visit changed: it says the request was sent. */

const DAYS_SHOWN = 14;

/** This screen sends cancellations and reschedules only; bookings come from the assistant (plan 36d). */
type DeskKind = Exclude<RequestKind, "book">;

export function NewRequestScreen({ visitId: initialVisit, kind: initialKind }: { visitId?: string; kind?: DeskKind | null }) {
  const state = useStaffDemoState();
  const actor = useActor("receptionist");
  const now = useNow(30_000);
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";

  const [visitId, setVisitId] = useState<string | null>(initialVisit ?? null);
  const [kind, setKind] = useState<DeskKind | null>(initialKind ?? null);
  const [count, setCount] = useState(DAYS_SHOWN);
  const [date, setDate] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!state || !actor) return <ApprovalsUnavailable title="Requests" />;

  const today = clinicNow(now).date;
  const eligible = eligibleVisits(state, now);
  const item = eligible.find((e) => e.visit.id === visitId) ?? null;
  const day = date ?? today;
  const slots = item && kind === "reschedule" ? rescheduleSlots(state, item.visit, day, now) : [];
  const availability: Remote<Availability> = {
    status: "ready",
    data: { doctorId: item?.visit.doctorId ?? "", date: day, timezone: "Asia/Kolkata", slots },
    error: null,
    reload: () => {},
    refresh: () => {},
    refreshing: false,
  };
  // A picked time is valid only while it is still in today's free list.
  const pickedFree = startTime !== null && slots.some((s) => s.startTime === startTime);
  const ready = item !== null && (kind === "cancel" || (kind === "reschedule" && pickedFree));
  const target = kind === "reschedule" && startTime ? { date: day, startTime } : undefined;

  const chooseVisit = (id: string | null) => {
    setVisitId(id);
    setKind(null);
    setDate(null);
    setStartTime(null);
    setError(null);
  };

  const send = () => {
    const store = staffDemo();
    setConfirming(false);
    if (!store || !item || !kind) return;
    const result =
      kind === "cancel"
        ? store.submit({ kind, visitId: item.visit.id, reason }, actor)
        : store.submit({ kind, visitId: item.visit.id, date: day, startTime: startTime ?? "", reason }, actor);
    if (result.ok) {
      toast({ message: "Request sent for approval", tone: "success" });
      router.replace(staffPaths.request(result.request.id));
    } else {
      setError(refusalMessage(result, "requester"));
      if (result.code === "SLOT_NOT_AVAILABLE") setStartTime(null);
    }
  };

  return (
    <ScrollView className="flex-1" {...keyboardScroll} contentContainerClassName={cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title="New request"
        description="Ask an admin to cancel a visit or move it to another time. Nothing changes until an admin approves."
        actions={<Button title="Cancel" variant="text" size="md" onPress={() => router.replace(staffPaths.requests())} />}
      />
      <SampleApprovalsBanner />

      {error ? (
        <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
          <Icon name="alert" tone="danger" />
          <Text variant="body-sm" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}

      <Step n={1} title="Visit" done={item !== null}>
        {item ? (
          <Card tone="outline" padding="md" className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1 gap-0.5">
              <Text variant="body" numberOfLines={1} className="font-inter-medium">
                {item.patientName}
              </Text>
              <Text variant="caption" numberOfLines={2}>
                {formatVisit(item.visit.date, item.visit.startTime, today)} · {item.doctorName} · {item.specialization}
                {item.visit.reason ? ` · ${item.visit.reason}` : ""}
              </Text>
            </View>
            <Button title="Change" variant="text" size="sm" onPress={() => chooseVisit(null)} />
          </Card>
        ) : (
          <Card tone="outline" padding="none">
            {visitId ? (
              <Text variant="body-sm" tone="danger" className="px-5 pt-4">
                That visit can&apos;t be changed now. Pick another one.
              </Text>
            ) : null}
            {eligible.length > 0 ? (
              <VisitPicker items={eligible} today={today} onPick={chooseVisit} />
            ) : (
              <EmptyState
                icon="appointment"
                title="No visits to change"
                description="Every sample visit has started, been cancelled, or already has a request waiting."
              />
            )}
          </Card>
        )}
      </Step>

      <Step n={2} title="What should change?" done={kind !== null} disabled={!item}>
        <View className="flex-row flex-wrap gap-2">
          <Chip
            label="Cancel visit"
            selected={kind === "cancel"}
            onPress={() => {
              setKind("cancel");
              setError(null);
            }}
          />
          <Chip
            label="Move to another time"
            selected={kind === "reschedule"}
            onPress={() => {
              setKind("reschedule");
              setError(null);
            }}
          />
        </View>
        {kind === "reschedule" && item ? (
          <View className="gap-4">
            <DateStrip
              dates={bookingDates(today, count)}
              selected={day}
              today={today}
              onSelect={(d) => {
                setDate(d);
                setStartTime(null);
              }}
              onMore={count <= MAX_DAYS_AHEAD ? () => setCount((c) => c + DAYS_SHOWN) : undefined}
            />
            <SlotPicker availability={availability} selected={pickedFree ? startTime : null} onPick={(s) => setStartTime(s.startTime.slice(0, 5))} />
            <Text variant="caption">Only free sample times for {item.doctorName} are shown. Sundays are closed.</Text>
          </View>
        ) : null}
      </Step>

      <Step n={3} title="Reason and send" disabled={!ready}>
        <Textarea
          label="Reason (optional)"
          value={reason}
          onChangeText={setReason}
          maxLength={REASON_MAX}
          showCount
          placeholder="For example: the patient called to cancel"
        />
        <Button title="Send for approval" size="md" className="self-start" onPress={() => setConfirming(true)} disabled={!ready} />
      </Step>

      <Modal
        visible={confirming && item !== null && kind !== null}
        onClose={() => setConfirming(false)}
        dismissible={false}
        title="Send this request?"
        description={item && kind ? requestSummary(item, kind, today, target) : ""}
        actions={
          <>
            <Button title="Back" variant="secondary" size="md" onPress={() => setConfirming(false)} />
            <Button title="Send" size="md" onPress={send} />
          </>
        }
      >
        <Text variant="caption" tone="secondary">
          An admin must approve it within 30 minutes, or it expires. Sample data: only the sample visit can change.
        </Text>
      </Modal>
    </ScrollView>
  );
}

function Step({ n, title, done, disabled, children }: { n: number; title: string; done?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <View className={cn("gap-3", disabled && "opacity-50")} aria-disabled={disabled}>
      <View className="flex-row items-center gap-3">
        <View className={cn("size-7 items-center justify-center rounded-full", done ? "bg-accent" : "bg-surface-secondary")}>
          {done ? (
            <Icon name="check" size="sm" tone="onAccent" />
          ) : (
            <Text variant="caption" tone="secondary" className="font-inter-semibold">
              {String(n)}
            </Text>
          )}
        </View>
        <Text variant="h4" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {disabled ? null : children}
    </View>
  );
}
