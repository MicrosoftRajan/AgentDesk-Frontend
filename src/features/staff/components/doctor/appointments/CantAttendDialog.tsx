import { useState } from "react";
import { View } from "react-native";

import { Button, Checkbox, Chip, Modal, Text, Textarea, useToast } from "@/shared/components/ui";

import { createChangeRequest, type ChangeRequestKind } from "../../../api/change-requests";
import { changeRequestErrorMessage, KIND_LABEL } from "../../../lib/change-requests";
import { InlineError } from "../../change-requests/ChangeRequestParts";

const MAX_REASON = 500;
const KINDS: ChangeRequestKind[] = ["replace_doctor", "reschedule"];

/**
 * Plan 55c: the doctor tells the clinic they can't attend one of their own visits. This only opens
 * a request for the admin; the visit itself doesn't change until the patient accepts a proposal.
 * The reason goes to the admins only, never to the patient.
 */
export function CantAttendDialog({
  appointmentId,
  visible,
  onClose,
  onSent,
}: {
  appointmentId: string;
  visible: boolean;
  onClose: () => void;
  /** After the request was opened. */
  onSent: (requestId: string) => void;
}) {
  const toast = useToast();
  const [kind, setKind] = useState<ChangeRequestKind>("replace_doctor");
  const [reason, setReason] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts fresh. Plan 77: reset while rendering when the input changes (React’s documented pattern), not in an effect after paint.
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setKind("replace_doctor");
      setReason("");
      setEmergency(false);
      setError(null);
    }
  }

  const trimmed = reason.trim();
  const close = () => {
    if (!busy) onClose();
  };

  const send = async () => {
    if (busy || trimmed.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await createChangeRequest({ appointmentId, kind, reason: trimmed, isEmergency: emergency });
      toast({ message: "Sent to the clinic admin", tone: "success" });
      onSent(saved.id);
    } catch (e) {
      // Stays open with the reason: a reload here would unmount the dialog and lose the message.
      setError(changeRequestErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={close}
      dismissible={!busy}
      title="Can't attend this visit?"
      description="An admin will find another doctor or time. The patient must accept before anything changes."
      actions={
        <>
          <Button title="Not now" variant="text" size="md" disabled={busy} onPress={close} />
          <Button title="Send to admin" size="md" loading={busy} disabled={trimmed.length === 0} onPress={() => void send()} />
        </>
      }
    >
      <View className="gap-4">
        <View className="gap-2">
          <Text variant="label" tone="secondary">
            You&apos;d prefer
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {KINDS.map((k) => (
              <Chip key={k} size="sm" label={KIND_LABEL[k]} selected={kind === k} disabled={busy} onPress={() => setKind(k)} />
            ))}
          </View>
        </View>
        <Textarea
          label="Reason"
          hint="Seen by clinic admins only. Never shown to the patient."
          value={reason}
          onChangeText={setReason}
          maxLength={MAX_REASON}
          showCount
          disabled={busy}
        />
        <Checkbox checked={emergency} onChange={setEmergency} disabled={busy} label="This is an emergency" />
        {error ? <InlineError message={error} /> : null}
      </View>
    </Modal>
  );
}
