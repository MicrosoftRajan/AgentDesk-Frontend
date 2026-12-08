import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Badge, Button, Card, EmptyState, Icon, Modal, Text, Textarea, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { clinicNow, formatTime, formatVisit } from "../../../patients/lib/clinic-time";
import { layoutFor } from "../../../patients/lib/layout";
import { staffDemo } from "../../demo";
import type { AppointmentStatus } from "../../api/types";
import { useNow } from "../../hooks/useNow";
import { useActor, useExpiryTicker, useStaffDemoState } from "../../hooks/useStaffDemo";
import {
  approveQuestion,
  expiryLabel,
  formatInstant,
  historyFor,
  refusalMessage,
  toRequestView,
  type RequestView,
} from "../../lib/approvals";
import { ageLabel } from "../../lib/patients";
import { ownRequest } from "../../lib/requests";
import type { FrontDeskRole } from "../../nav";
import { staffPaths } from "../../paths";
import { PageHeader } from "../PageHeader";
import { StatusBadge } from "../StatusBadge";
import { TimeBox } from "../TimeBox";
import { ApprovalsUnavailable } from "./ApprovalsScreen";
import { HistoryList } from "./HistoryList";
import { RequestStatusBadge } from "./RequestStatusBadge";
import { SampleApprovalsBanner } from "./SampleApprovalsBanner";

/* One approval request (plan 36b). Sample data only.
- Plan 36c: receptionists open this screen too (`role="receptionist"`), for their own requests only.
  Someone else's request is "not found", and they never get Approve or Reject.
- Approve and Reject show only when this admin may decide.
- The store re-checks every rule (role, own request, expiry, duplicates, the slot), so a refusal is
  shown inline rather than trusted to the buttons alone. */

const NOTE_MAX = 200;

const BLOCKED_TEXT = {
  own: "You sent this request. Another admin must approve or reject it.",
  expired: "This request expired before anyone decided it. The visit was not changed.",
  "not-admin": "Only an admin can approve or reject requests.",
} as const;

export function ApprovalDetailScreen({ id, role = "admin" }: { id: string; role?: FrontDeskRole }) {
  const state = useStaffDemoState();
  const actor = useActor(role);
  const now = useNow(15_000);
  const toast = useToast();
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  useExpiryTicker();

  if (!state || !actor) return <ApprovalsUnavailable title={role === "admin" ? "Approvals" : "Requests"} />;

  const request = role === "admin" ? state.requests.find((r) => r.id === id) : ownRequest(state, actor.userId, id);
  const back = () => router.replace(role === "admin" ? staffPaths.approvals() : staffPaths.requests());
  if (!request) {
    return (
      <View className="flex-1 items-center justify-center p-8">
        <EmptyState
          icon="inbox"
          title="Request not found"
          description="It may have been from an earlier session. Sample requests reset when the app reloads."
          action={<Button title={role === "admin" ? "Back to Approvals" : "Back to My requests"} variant="secondary" size="md" onPress={back} />}
        />
      </View>
    );
  }

  const today = clinicNow(now).date;
  const view = toRequestView(state, request, actor, now);
  const history = historyFor(state, request.id, actor).map((entry) => ({ entry }));

  const decide = (kind: "approve" | "reject") => {
    const store = staffDemo();
    if (!store) return;
    const result = kind === "approve" ? store.approve(request.id, actor) : store.reject(request.id, actor, note);
    setDialog(null);
    if (result.ok) {
      setError(null);
      setNote("");
      toast({ message: kind === "approve" ? "Request approved" : "Request rejected", tone: "success" });
    } else {
      setError(refusalMessage(result));
    }
  };

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn("mx-auto w-full max-w-[960px] gap-6 pb-safe", phone ? "p-4" : "p-8")}>
      <PageHeader
        title={view.kind === "cancel" ? "Cancellation request" : view.kind === "book" ? "Booking request" : "Reschedule request"}
        description={`Sent by ${view.requestedByLabel.toLowerCase()} · ${formatInstant(view.createdAt, today)}`}
        actions={<Button title={role === "admin" ? "All requests" : "My requests"} variant="text" size="md" onPress={back} />}
      />
      <SampleApprovalsBanner />

      <View className="flex-row flex-wrap items-center gap-3">
        <RequestStatusBadge status={view.status} />
        {view.expiresInMs !== null ? <ExpiryText ms={view.expiresInMs} /> : null}
      </View>

      {error ? (
        <View accessibilityRole="alert" className="flex-row gap-3 rounded-lg border border-danger bg-danger-soft p-4 native:corner-squircle">
          <Icon name="alert" tone="danger" />
          <Text variant="body-sm" className="flex-1">
            {error}
          </Text>
        </View>
      ) : null}

      <View className={cn("gap-6", !phone && "flex-row items-start")}>
        <View className="min-w-0 flex-1 gap-6">
          <ChangeCard view={view} today={today} />
          <Section title="Appointment">
            <Field label="Doctor" value={view.doctor ? `${view.doctor.fullName} · ${view.doctor.specialization}` : "—"} />
            <Field
              label={view.kind === "book" ? "Requested for" : "Booked for"}
              value={
                view.original
                  ? formatVisit(view.original.date, view.original.startTime, today)
                  : view.requested
                    ? `${formatVisit(view.requested.date, view.requested.startTime, today)} (new booking, not booked yet)`
                    : "—"
              }
            />
            {view.original ? (
              <Field label="Visit status">
                <StatusBadge status={view.original.status as AppointmentStatus} />
              </Field>
            ) : null}
            <Field
              label="Reason for visit"
              value={(request.visitId ? state.visits.find((v) => v.id === request.visitId)?.reason : request.reason) ?? "Not given"}
            />
          </Section>
        </View>

        <View className={cn("gap-6", phone ? "w-full" : "w-80")}>
          <Section title="Patient">
            <Field label="Name" value={view.patient?.fullName ?? "Unknown patient"} />
            {view.patient ? <Field label="Age" value={ageLabel(view.patient.dateOfBirth, today)} /> : null}
          </Section>
          <Section title="Request">
            <Field label="Why" value={view.reason ?? "No reason given"} />
            <Field label="Sent" value={formatInstant(view.createdAt, today)} />
            {view.decidedAt ? (
              <Field
                label={view.status === "approved" ? "Approved" : "Rejected"}
                value={`${formatInstant(view.decidedAt, today)} by ${view.decidedByLabel?.toLowerCase() ?? "an admin"}`}
              />
            ) : null}
            {view.note ? <Field label="Note" value={view.note} /> : null}
          </Section>
        </View>
      </View>

      <Decision view={view} role={role} onApprove={() => setDialog("approve")} onReject={() => setDialog("reject")} />

      <Section title="History">
        <HistoryList items={history} today={today} />
      </Section>

      <Modal
        visible={dialog === "approve"}
        onClose={() => setDialog(null)}
        dismissible={false}
        title={view.kind === "cancel" ? "Approve cancellation?" : view.kind === "book" ? "Approve booking?" : "Approve new time?"}
        description={approveQuestion(view, today)}
        actions={
          <>
            <Button title="Back" variant="secondary" size="md" onPress={() => setDialog(null)} />
            <Button title="Approve" size="md" onPress={() => decide("approve")} />
          </>
        }
      >
        <Text variant="caption" tone="secondary">
          Sample data: only the sample visit changes.
        </Text>
      </Modal>

      <Modal
        visible={dialog === "reject"}
        onClose={() => setDialog(null)}
        dismissible={false}
        title="Reject request?"
        description="The visit stays exactly as it is."
        actions={
          <>
            <Button title="Back" variant="secondary" size="md" onPress={() => setDialog(null)} />
            <Button title="Reject" variant="destructive" size="md" onPress={() => decide("reject")} />
          </>
        }
      >
        <Textarea
          label="Note for the front desk (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={NOTE_MAX}
          showCount
          placeholder="For example: the doctor prefers to keep this slot"
        />
      </Modal>
    </ScrollView>
  );
}

function ExpiryText({ ms }: { ms: number }) {
  const { text, urgent } = expiryLabel(ms);
  return (
    <View className="flex-row items-center gap-1.5">
      <Icon name="clock" size="sm" tone={urgent ? "danger" : "secondary"} />
      <Text variant="body-sm" tone={urgent ? "danger" : "secondary"}>
        {text}
      </Text>
    </View>
  );
}

function ChangeCard({ view, today }: { view: RequestView; today: string }) {
  const from = view.original ? formatVisit(view.original.date, view.original.startTime, today) : "—";
  if (view.kind === "cancel") {
    return (
      <Section title="Requested change">
        <Text variant="body">Cancel this visit ({from}).</Text>
      </Section>
    );
  }
  const to = view.requested ? formatVisit(view.requested.date, view.requested.startTime, today) : "—";
  if (view.kind === "book") {
    return (
      <Section title="Requested change">
        <TimeBox label="Book a new visit" value={to} accent />
        {view.slotStillFree !== null ? (
          <Badge label={view.slotStillFree ? "Still free" : "No longer free"} tone={view.slotStillFree ? "success" : "danger"} />
        ) : null}
        {view.resultVisit ? (
          <Text variant="body-sm" tone="secondary">
            Booked as a sample visit for {formatVisit(view.resultVisit.date, view.resultVisit.startTime, today)}–{formatTime(view.resultVisit.endTime)}.
          </Text>
        ) : null}
      </Section>
    );
  }
  return (
    <Section title="Requested change">
      <View className="flex-row flex-wrap items-center gap-3">
        <TimeBox label="Now" value={from} />
        <Icon name="chevron-right" tone="tertiary" />
        <TimeBox label="Requested" value={to} accent />
      </View>
      {view.slotStillFree !== null ? (
        <Badge label={view.slotStillFree ? "Still free" : "No longer free"} tone={view.slotStillFree ? "success" : "danger"} />
      ) : null}
      {view.resultVisit ? (
        <Text variant="body-sm" tone="secondary">
          Moved to {formatVisit(view.resultVisit.date, view.resultVisit.startTime, today)}–{formatTime(view.resultVisit.endTime)}.
        </Text>
      ) : null}
    </Section>
  );
}

function Decision({
  view,
  role,
  onApprove,
  onReject,
}: {
  view: RequestView;
  role: FrontDeskRole;
  onApprove: () => void;
  onReject: () => void;
}) {
  if (role === "receptionist") {
    // Receptionists never decide; they see where their request stands.
    const text =
      view.status === "pending" && view.blockedReason !== "expired"
        ? "Waiting for an admin to decide. The visit stays as it is until then."
        : view.status === "expired" || view.blockedReason === "expired"
          ? BLOCKED_TEXT.expired
          : null;
    return text ? <Notice text={text} /> : null;
  }
  if (view.canDecide) {
    return (
      <Card tone="outline" padding="lg" className="gap-4">
        <Text variant="body-sm" tone="secondary">
          {view.kind === "reschedule"
            ? "Approving checks the requested time again before moving the sample visit."
            : view.kind === "book"
              ? "Approving checks the requested time again before creating the sample visit."
              : "Approving cancels the sample visit."}
        </Text>
        <View className="flex-row flex-wrap gap-3">
          <Button title="Approve" size="md" onPress={onApprove} />
          <Button title="Reject" variant="secondary" size="md" onPress={onReject} />
        </View>
      </Card>
    );
  }
  if (view.blockedReason === "own" || view.blockedReason === "expired" || view.blockedReason === "not-admin") {
    return <Notice text={BLOCKED_TEXT[view.blockedReason]} />;
  }
  return null; // Decided: the status, decision and history already say what happened.
}

function Notice({ text }: { text: string }) {
  return (
    <View className="flex-row gap-3 rounded-lg border border-border bg-surface-secondary p-4 native:corner-squircle">
      <Icon name="info" tone="secondary" />
      <Text variant="body-sm" tone="secondary" className="flex-1">
        {text}
      </Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card tone="outline" padding="lg" className="gap-3">
      <Text variant="label" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Card>
  );
}

function Field({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  return (
    <View className="gap-0.5">
      <Text variant="caption" tone="secondary">
        {label}
      </Text>
      {children ?? <Text variant="body-sm">{value}</Text>}
    </View>
  );
}
