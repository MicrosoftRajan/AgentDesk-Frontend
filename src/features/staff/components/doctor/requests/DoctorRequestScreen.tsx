import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View, useWindowDimensions } from "react-native";

import { Badge, Button, Card, EmptyState, Modal, Text, useToast } from "@/shared/components/ui";
import { cn } from "@/shared/lib/cn";

import { formatTime, formatVisit } from "../../../../patients/lib/clinic-time";
import { layoutFor } from "../../../../patients/lib/layout";
import { withdrawChangeRequest, type ChangeRequestDetail } from "../../../api/change-requests";
import { useChangeRequest } from "../../../hooks/useChangeRequests";
import { changeRequestErrorMessage, doctorCanWithdraw, KIND_LABEL } from "../../../lib/change-requests";
import { clinicDay } from "../../../lib/dashboard";
import { doctorPaths } from "../../../paths";
import { ChangeRequestStatusBadge, ChangeRequestTimeline, InfoLine, InlineError } from "../../change-requests/ChangeRequestParts";
import { PageHeader } from "../../PageHeader";
import { SectionError } from "../../SectionCard";
import { DetailScreenSkeleton } from "../../skeletons/DetailScreenSkeleton";

/**
 * Plan 55c: one of the doctor's own "can't attend" requests. Shows where it stands and its history.
 * The doctor can withdraw it only before the admin sends a proposal to the patient; every other
 * step belongs to the admin and the patient. Refreshes live.
 */
export function DoctorRequestScreen({ id }: { id: string }) {
  const request = useChangeRequest(id);
  const phone = layoutFor(useWindowDimensions().width).nav === "tabs";
  const pad = cn("mx-auto w-full max-w-[880px] gap-6 pb-safe", phone ? "p-4" : "p-8");
  const today = clinicDay(new Date()).today;
  const back = <Button title="My requests" variant="text" size="md" onPress={() => router.push(doctorPaths.requests())} />;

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
            description="It isn't one of your requests, or it was removed."
            action={<Button title="My requests" size="md" onPress={() => router.replace(doctorPaths.requests())} />}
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
  const visit = `${formatVisit(r.appointment.date, r.appointment.startTime, today)} – ${formatTime(r.appointment.endTime)}`;

  return (
    <ScrollView className="flex-1" contentContainerClassName={pad}>
      <PageHeader title="Request" actions={back} />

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
          <InfoLine icon="doctor" label="You'd prefer" value={KIND_LABEL[r.kind]} />
          <InfoLine icon="chat" label="Your reason (admins only)" value={r.reason} />
        </View>
        <Button
          title="Open the visit"
          variant="text"
          size="sm"
          className="self-start"
          onPress={() => router.push(doctorPaths.appointment(r.appointment.id))}
        />
      </Card>

      <Outcome request={r} today={today} />

      {doctorCanWithdraw(r.status) ? <WithdrawCard id={r.id} onDone={request.refresh} /> : null}

      <Card tone="outline" padding="lg" className="gap-4">
        <Text variant="label">History</Text>
        <ChangeRequestTimeline events={r.events} today={today} />
      </Card>
    </ScrollView>
  );
}

/* What happened so far, in plain words. The proposal is shown as the admin sent it. */
function Outcome({ request: r, today }: { request: ChangeRequestDetail; today: string }) {
  const proposal = r.proposal;
  const text: Record<ChangeRequestDetail["status"], string> = {
    pending: "Waiting for an admin to review it.",
    under_review: "An admin is finding another doctor or time.",
    awaiting_patient_confirmation: "The clinic sent a proposal. The visit stays as it is until the patient accepts.",
    approved: "The patient accepted. The visit was moved.",
    rejected: "An admin rejected the request. The visit is unchanged.",
    withdrawn: "This request is closed. The visit is unchanged unless it was cancelled or moved.",
  };
  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="gap-1">
        <Text variant="label">Status</Text>
        <Text variant="body-sm" tone="secondary">
          {text[r.status]}
        </Text>
      </View>
      {proposal ? (
        <View className="gap-3 rounded-lg bg-canvas-subtle p-4 native:corner-squircle">
          <InfoLine icon="doctor" label="Proposed doctor" value={`${proposal.doctor.fullName} · ${proposal.doctor.specialization}`} />
          <InfoLine
            icon="clock"
            label="Proposed time"
            value={`${formatVisit(proposal.date, proposal.startTime, today)} – ${formatTime(proposal.endTime)}`}
          />
        </View>
      ) : null}
      {r.status === "rejected" && r.decision?.note ? <InfoLine icon="chat" label="Admin's note" value={r.decision.note} /> : null}
    </Card>
  );
}

function WithdrawCard({ id, onDone }: { id: string; onDone: () => void }) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await withdrawChangeRequest(id);
      setAsking(false);
      toast({ message: "Request withdrawn", tone: "success" });
      onDone();
    } catch (e) {
      // A toast too: if the request moved on, the refresh removes this card and its message.
      const message = changeRequestErrorMessage(e);
      setAsking(false);
      setError(message);
      toast({ message, tone: "danger" });
      onDone();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card tone="outline" padding="lg" className="gap-4">
      <View className="gap-1">
        <Text variant="label">Can attend after all?</Text>
        <Text variant="body-sm" tone="secondary">
          You can withdraw this request until the clinic sends a proposal to the patient.
        </Text>
      </View>
      {error ? <InlineError message={error} /> : null}
      <Button title="Withdraw request" variant="outline" size="md" className="self-start" disabled={busy} onPress={() => setAsking(true)} />
      <Modal
        visible={asking}
        onClose={() => !busy && setAsking(false)}
        dismissible={false}
        title="Withdraw this request?"
        description="The visit stays with you, as booked. The admins are told."
        actions={
          <>
            <Button title="Keep request" variant="text" size="md" disabled={busy} onPress={() => setAsking(false)} />
            <Button title="Withdraw" size="md" loading={busy} onPress={() => void withdraw()} />
          </>
        }
      />
    </Card>
  );
}
