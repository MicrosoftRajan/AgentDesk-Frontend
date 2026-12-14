import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Badge, Button, Card, EmptyState, Icon, Modal, Text, Textarea, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatTime, formatVisit } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import {
  pullBackProposal,
  recordPhoneAnswer,
  rejectChangeRequest,
  startReview,
  type ChangeRequestDetail,
  type StepResult,
} from "../../api/change-requests";
import { useChangeRequest } from "../../hooks/useChangeRequests";
import { adminActions, changeRequestErrorMessage, isStale, KIND_LABEL, type AdminAction } from "../../lib/change-requests";
import { clinicDay } from "../../lib/dashboard";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { SectionError } from "../SectionCard";
import { DetailScreenSkeleton } from "../skeletons/DetailScreenSkeleton";
import { TimeBox } from "../TimeBox";
import { ChangeRequestStatusBadge, ChangeRequestTimeline, formatInstant, InfoLine, InlineError } from "./ChangeRequestParts";
import { ProposePanel } from "./ProposePanel";

type Dialog = Exclude<AdminAction, "review" | "takeOver" | "propose">;

const DIALOGS: Record<
  Dialog,
  { title: string; description: string; noteLabel: string; noteRequired: boolean; action: string; destructive?: boolean; done: string }
> = {
  reject: {
    title: "Reject this request?",
    description: "The visit stays as booked. The doctor is told, and so is the patient if a proposal was sent.",
    noteLabel: "Reason for the doctor",
    noteRequired: true,
    action: "Reject request",
    destructive: true,
    done: "Request rejected",
  },
  pullBack: {
    title: "Pull back the proposal?",
    description: "The held time is released and the patient is told their visit is unchanged. You can propose again.",
    noteLabel: "Note (optional, clinic only)",
    noteRequired: false,
    action: "Pull back",
    done: "Proposal pulled back",
  },
  phoneConfirm: {
    title: "Record that the patient accepted?",
    description: "Use this only after the patient agreed on the phone. The visit moves to the proposed doctor and time now.",
    noteLabel: "Note (optional, clinic only)",
    noteRequired: false,
    action: "Record acceptance",
    done: "Visit moved",
  },
  phoneDecline: {
    title: "Record that the patient declined?",
    description: "The held time is released and the request goes back to review.",
    noteLabel: "Note (optional, clinic only)",
    noteRequired: false,
    action: "Record decline",
    done: "Decline recorded",
  },
};

const BUTTON_LABEL: Record<AdminAction, string> = {
  review: "Start review",
  takeOver: "Take over review",
  propose: "Propose a change",
  pullBack: "Pull back proposal",
  reject: "Reject",
  phoneConfirm: "Patient accepted by phone",
  phoneDecline: "Patient declined by phone",
};

/**
 * Plan 55c: one visit change request, for admins. Shows the request, the visit, the patient's basics
 * (name and age only) and the history, and offers only the steps the current status allows. The
 * server re-checks each step under a lock; a refused step shows why and refetches. Refreshes live.
 */
export function ChangeRequestDetailScreen({ id }: { id: string }) {
  const request = useChangeRequest(id);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[960px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const today = clinicDay(new Date()).today;
  const back = <Button title="All visit changes" variant="text" size="md" onPress={() => router.push(staffPaths.visitChanges())} />;

  if (request.status === "loading") {
    return (
      <DetailScreenSkeleton pad={pad} variant="request" label="Loading request" />
    );
  }
  if (request.status === "error") {
    return (
      <ScrollView contentContainerClassName={pad}>
        {request.error.code === "CHANGE_REQUEST_NOT_FOUND" ? (
          <EmptyState
            icon="calendar-sync"
            title="Request not found"
            description="It may have been removed, or the link is wrong."
            action={<Button title="All visit changes" size="md" onPress={() => router.replace(staffPaths.visitChanges())} />}
          />
        ) : (
          <Card tone="outline" padding="none">
            <SectionError error={request.error} onRetry={request.reload} />
          </Card>
        )}
      </ScrollView>
    );
  }

  const r = request.data;
  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader title="Visit change" actions={back} />
      <Summary request={r} today={today} />
      <Actions key={`${r.id}:${r.status}`} request={r} today={today} refresh={request.refresh} />
      <Card tone="outline" padding="lg" className="gap-4">
        <Text variant="label">History</Text>
        <ChangeRequestTimeline events={r.events} today={today} />
      </Card>
    </ScrollView>
  );
}

function Summary({ request: r, today }: { request: ChangeRequestDetail; today: string }) {
  const visit = `${formatVisit(r.appointment.date, r.appointment.startTime, today)} – ${formatTime(r.appointment.endTime)}`;
  return (
    <Card tone="outline" padding="lg" className="gap-5">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="caption">Patient</Text>
          <Text variant="h4" numberOfLines={2}>
            {`${r.patient.fullName}, ${r.patient.age}`}
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center justify-end gap-2">
          {r.isEmergency ? <Badge label="Emergency" tone="danger" /> : null}
          <ChangeRequestStatusBadge status={r.status} />
        </View>
      </View>

      <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
        <InfoLine icon="appointment" label="Visit" value={visit} />
        <InfoLine icon="doctor" label="Doctor who can't attend" value={`${r.doctor.fullName} · ${r.doctor.specialization}`} />
        <InfoLine icon="calendar-sync" label="Doctor's preference" value={KIND_LABEL[r.kind]} />
        <InfoLine icon="chat" label="Reason (never shown to the patient)" value={r.reason} />
        {r.suggested ? (
          <InfoLine
            icon="clock"
            label="Doctor suggested"
            value={r.suggested.startTime ? formatVisit(r.suggested.date, r.suggested.startTime, today) : r.suggested.date}
          />
        ) : null}
        <InfoLine icon="send" label="Sent" value={formatInstant(r.createdAt, today)} />
      </View>

      {r.review && (r.status === "pending" || r.status === "under_review") ? (
        <View className="flex-row items-start gap-3">
          <Icon name="info" tone="secondary" />
          <Text variant="body-sm" tone="secondary" className="flex-1">
            {r.review.byYou ? "You're reviewing this request." : "Another admin is reviewing this request."}
          </Text>
        </View>
      ) : null}

      {r.proposal ? (
        <View className="gap-3">
          <Text variant="label">{r.status === "approved" ? "Accepted change" : "Proposal sent to the patient"}</Text>
          <View className="flex-row flex-wrap gap-3">
            <TimeBox label="Was" value={`${r.doctor.fullName}\n${formatVisit(r.appointment.date, r.appointment.startTime, today)}`} />
            <TimeBox
              label={r.status === "approved" ? "Now" : "Proposed"}
              accent
              value={`${r.proposal.doctor.fullName}\n${formatVisit(r.proposal.date, r.proposal.startTime, today)} – ${formatTime(r.proposal.endTime)}`}
            />
          </View>
          <Text variant="caption">
            {r.status === "approved" && r.response
              ? `Accepted ${r.response.method === "phone" ? "by phone" : "in the app"} · ${formatInstant(r.response.at, today)}`
              : `Waiting since ${formatInstant(r.proposal.proposedAt, today)}. The patient can accept or decline in the app, or you can record their answer by phone.`}
          </Text>
        </View>
      ) : null}

      {r.decision?.note ? <InfoLine icon="chat" label="Decision note" value={r.decision.note} /> : null}

      <View className="flex-row flex-wrap gap-3">
        <Button title="Open the visit" variant="text" size="sm" onPress={() => router.push(staffPaths.appointment("admin", r.appointment.id))} />
        {r.resultAppointmentId ? (
          <Button
            title="Open the new visit"
            variant="text"
            size="sm"
            onPress={() => router.push(staffPaths.appointment("admin", r.resultAppointmentId!))}
          />
        ) : null}
      </View>
    </Card>
  );
}

function Actions({ request: r, today, refresh }: { request: ChangeRequestDetail; today: string; refresh: () => void }) {
  const toast = useToast();
  const actions = adminActions(r.status, r.review);
  const [proposing, setProposing] = useState(false);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (actions.length === 0) return null;

  const run = async (call: () => Promise<StepResult>, done: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await call();
      setDialog(null);
      toast({ message: done, tone: "success" });
      refresh();
    } catch (e) {
      // A toast too: when the request moved on, the refresh replaces this card and its message.
      const message = changeRequestErrorMessage(e);
      setDialog(null);
      setError(message);
      toast({ message, tone: "danger" });
      if (isStale(e)) refresh();
    } finally {
      setBusy(false);
    }
  };

  const confirmDialog = () => {
    if (!dialog) return;
    const text = note.trim();
    const call: Record<Dialog, () => Promise<StepResult>> = {
      reject: () => rejectChangeRequest(r.id, text),
      pullBack: () => pullBackProposal(r.id, text),
      phoneConfirm: () => recordPhoneAnswer(r.id, "confirm", text),
      phoneDecline: () => recordPhoneAnswer(r.id, "decline", text),
    };
    void run(call[dialog], DIALOGS[dialog].done);
  };

  const press = (a: AdminAction) => {
    setError(null);
    if (a === "review" || a === "takeOver") void run(() => startReview(r.id), a === "review" ? "Review started" : "You're now reviewing");
    else if (a === "propose") setProposing(true);
    else {
      setNote("");
      setDialog(a);
    }
  };

  const d = dialog ? DIALOGS[dialog] : null;
  const noteMissing = !!d?.noteRequired && note.trim().length === 0;

  return (
    <>
      <Card tone="outline" padding="lg" className="gap-4">
        <View className="gap-1">
          <Text variant="label">Next step</Text>
          <Text variant="body-sm" tone="secondary">
            {r.status === "awaiting_patient_confirmation"
              ? "Waiting for the patient. If they answered by phone, record it here."
              : "Review the request, then propose another doctor or time, or reject it."}
          </Text>
        </View>
        {error ? <InlineError message={error} /> : null}
        <View className="flex-row flex-wrap gap-3">
          {actions.map((a) => (
            <Button
              key={a}
              title={BUTTON_LABEL[a]}
              variant={a === "reject" ? "text-danger" : a === "propose" || a === "review" ? "primary" : "outline"}
              size="md"
              disabled={busy || (a === "propose" && proposing)}
              loading={busy && (a === "review" || a === "takeOver") && dialog === null}
              onPress={() => press(a)}
            />
          ))}
        </View>
      </Card>

      {proposing && actions.includes("propose") ? (
        <ProposePanel
          request={r}
          today={today}
          onProposed={() => {
            setProposing(false);
            refresh();
          }}
          onClose={() => setProposing(false)}
          onStale={refresh}
        />
      ) : null}

      <Modal
        visible={d !== null}
        onClose={() => !busy && setDialog(null)}
        dismissible={false}
        title={d?.title ?? ""}
        description={d?.description}
        actions={
          <>
            <Button title="Back" variant="text" size="md" disabled={busy} onPress={() => setDialog(null)} />
            <Button
              title={d?.action ?? ""}
              variant={d?.destructive ? "destructive" : "primary"}
              size="md"
              loading={busy}
              disabled={noteMissing}
              onPress={confirmDialog}
            />
          </>
        }
      >
        <Textarea
          label={d?.noteLabel ?? ""}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          showCount
          disabled={busy}
          error={noteMissing && note.length > 0 ? "Write a short reason" : undefined}
        />
      </Modal>
    </>
  );
}
