import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ApiError } from "@/shared/api/client";
import { Button, Icon, Modal, Text, useToast } from "@/shared/components/ui";

import type { AppointmentView, PendingChange } from "@/features/patients/api/types";
import { formatDay, formatTime } from "@/features/patients/lib/clinic-time";

import { acceptProposal, declineProposal } from "../api/change-requests";

type Proposed = NonNullable<PendingChange["proposed"]>;

/** Refusals that mean the proposal is gone or changed (pulled back, already answered, time taken). */
const GONE = new Set(["CHANGE_REQUEST_NOT_OPEN", "CHANGE_REQUEST_NOT_FOUND", "PROPOSAL_UNAVAILABLE"]);

/**
 * Plan 55c: the clinic's proposed change to one of the patient's visits. Fixed wording: the patient
 * never sees the doctor's reason. Accept moves the visit; Decline keeps it and the clinic looks again.
 * Both ask first and can't be sent twice. Nothing changes until the patient answers.
 */
export function ProposalCard({
  appointment: a,
  change,
  today,
  onChanged,
}: {
  appointment: AppointmentView;
  change: PendingChange & { proposed: Proposed };
  today: string;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [asking, setAsking] = useState<"accept" | "decline" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = change.proposed;

  const answer = async (choice: "accept" | "decline") => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (choice === "accept") {
        const saved = await acceptProposal(change.requestId);
        setAsking(null);
        toast({ message: "Visit changed", tone: "success" });
        if (saved.resultAppointmentId) router.replace({ pathname: "/patient/appointments/[id]", params: { id: saved.resultAppointmentId } });
        else onChanged();
      } else {
        await declineProposal(change.requestId);
        setAsking(null);
        toast({ message: "Declined. The clinic will contact you with another option.", tone: "success" });
        onChanged();
      }
    } catch (e) {
      setAsking(null);
      const gone = e instanceof ApiError && GONE.has(e.code);
      const message = gone
        ? "This proposal is no longer available. Your visit is unchanged unless the clinic tells you otherwise."
        : e instanceof ApiError
          ? e.message
          : "Couldn't send your answer. Try again.";
      setError(message);
      toast({ message, tone: "danger" });
      if (gone) onChanged();
    } finally {
      setBusy(false);
    }
  };

  const proposedWhen = `${formatDay(p.date, today)}, ${formatTime(p.startTime)} – ${formatTime(p.endTime)}`;

  return (
    <View className="gap-4 rounded-xl border border-warning bg-warning-soft p-5 native:corner-squircle">
      <View className="flex-row items-start gap-3">
        <Icon name="calendar-sync" tone="warning" />
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="label" accessibilityRole="header">
            The clinic proposes a change
          </Text>
          <Text variant="body-sm" tone="secondary">
            Your doctor is unavailable for this visit. Your visit stays as it is until you accept.
          </Text>
        </View>
      </View>

      <View className="gap-3 rounded-lg bg-surface p-4 native:corner-squircle">
        <Row label="Now" value={`${a.doctor.fullName} · ${formatDay(a.date, today)}, ${formatTime(a.startTime)}`} />
        <Row
          label="Proposed"
          strong
          value={`${p.doctorName} (${p.specialization}) · ${proposedWhen}`}
        />
        <Text variant="caption">
          {change.changesDoctor && change.changesTime
            ? "A different doctor, at a different time."
            : change.changesDoctor
              ? "A different doctor, at the same time."
              : "The same doctor, at a different time."}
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
        <Button title="Accept change" disabled={busy} onPress={() => setAsking("accept")} />
        <Button title="Decline" variant="outline" disabled={busy} onPress={() => setAsking("decline")} />
      </View>

      <Modal
        visible={asking !== null}
        onClose={() => !busy && setAsking(null)}
        dismissible={false}
        title={asking === "accept" ? "Accept the new visit?" : "Decline the proposal?"}
        description={
          asking === "accept"
            ? `Your visit moves to ${p.doctorName}, ${proposedWhen}.`
            : "Your visit stays as it is for now. The clinic will contact you with another option."
        }
        actions={
          <>
            <Button title="Back" variant="text" size="md" disabled={busy} onPress={() => setAsking(null)} />
            <Button
              title={asking === "accept" ? "Accept" : "Decline proposal"}
              variant={asking === "accept" ? "primary" : "destructive"}
              size="md"
              loading={busy}
              onPress={() => asking && void answer(asking)}
            />
          </>
        }
      />
    </View>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="gap-0.5">
      <Text variant="caption">{label}</Text>
      <Text variant={strong ? "label" : "body-sm"} tone={strong ? "default" : "secondary"}>
        {value}
      </Text>
    </View>
  );
}
