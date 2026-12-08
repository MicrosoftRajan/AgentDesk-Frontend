import { useState } from "react";

import { Button, Modal, Text, useToast } from "@/shared/components/ui";

import { cancelAppointment } from "@/features/patients/api/dashboard";
import { demoText } from "@/features/patients/fixtures";
import type { AppointmentView } from "@/features/patients/api/types";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { formatVisit } from "@/features/patients/lib/clinic-time";

export type CancelAppointmentDialogProps = {
  appointment: AppointmentView | null;
  today: string;
  onClose: () => void;
  /** Called only after the server confirms the cancellation. */
  onCancelled: () => void;
  /** Staff screens (plan 35b): the real cancel call (no demo fixtures) and the patient's name in the message. */
  cancel?: (id: string) => Promise<unknown>;
  patientName?: string;
};

/**
 * Confirms, then cancels through the appointments API. Success feedback appears only after the
 * server says the appointment is cancelled; failures stay in the dialog with the server's reason.
 */
export function CancelAppointmentDialog({
  appointment,
  today,
  onClose,
  onCancelled,
  cancel,
  patientName,
}: CancelAppointmentDialogProps) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const confirm = async () => {
    if (!appointment) return;
    setBusy(true);
    setError(null);
    try {
      if (cancel) {
        await cancel(appointment.id);
        toast({ message: "Appointment cancelled", tone: "success" });
      } else {
        await cancelAppointment(appointment.id);
        toast({ message: demoText("Appointment cancelled", "cancelled"), tone: "success" });
      }
      onCancelled();
      onClose();
    } catch (e) {
      setError(toRemoteError(e).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={appointment !== null}
      onClose={close}
      dismissible={!busy}
      title="Cancel this appointment?"
      description={
        appointment
          ? `${patientName ? `${patientName} with ` : ""}${appointment.doctor.fullName} · ${formatVisit(appointment.date, appointment.startTime, today)}. The time will be released for other patients.`
          : undefined
      }
      actions={
        <>
          <Button title="Keep it" variant="text" size="md" disabled={busy} onPress={close} />
          <Button title="Cancel appointment" variant="destructive" size="md" loading={busy} onPress={() => void confirm()} />
        </>
      }
    >
      {error ? (
        <Text accessibilityLiveRegion="polite" variant="body-sm" tone="danger">
          {error}
        </Text>
      ) : null}
    </Modal>
  );
}
