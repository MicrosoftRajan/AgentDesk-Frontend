import { useEffect, useState } from "react";

import { useToast } from "@/shared/components/ui";
import { toRemoteError } from "@/shared/hooks/useRemoteData";
import { bookAppointment, getAppointment, rescheduleAppointment, type AppointmentView } from "@/features/appointments/api/appointments";
import { CancelAppointmentDialog } from "@/features/appointments/components/CancelAppointmentDialog";
import { ConfirmSlotSheet } from "@/features/appointments/components/ConfirmSlotSheet";
import { cancelAppointment } from "@/features/patients/api/dashboard";

import { clinicNow } from "../lib/clinic-time";
import { confirmPlan } from "./confirm";
import type { PatientAssistant } from "./usePatientAssistant";

/* Plan 70g (Q2): a draft's Confirm opens the manual flow's own confirm step, over the assistant:
- book: ConfirmSlotSheet → bookAppointment (with the optional reason, as in the manual flow);
- move: ConfirmSlotSheet in reschedule mode → rescheduleAppointment;
- cancel: CancelAppointmentDialog → the cancel call.
Same API, same checks, same error messages and free-time alternatives as the manual flow. Only the
sheet's or dialog's own button changes anything. The live screen exists only with demo mode off, so
these calls are always the real API. Afterwards the session asks the server to confirm the record. */

export function PatientConfirm({ assistant }: { assistant: PatientAssistant }) {
  const toast = useToast();
  const { confirming, confirmClosed, confirmDone } = assistant;
  const plan = confirming ? confirmPlan(confirming.draft) : null;
  const today = clinicNow(new Date()).date;
  /** Reschedule and cancel: the visit as the appointment API shows it now. */
  const [visit, setVisit] = useState<AppointmentView | null>(null);

  const appointmentId = plan && plan.mode !== "book" ? plan.appointmentId : null;
  // Plan 77: a new visit starts empty, cleared while rendering (not in the effect); the effect only fetches.
  const [prevAppointmentId, setPrevAppointmentId] = useState(appointmentId);
  if (appointmentId !== prevAppointmentId) {
    setPrevAppointmentId(appointmentId);
    setVisit(null);
  }
  useEffect(() => {
    if (!appointmentId) return;
    let live = true;
    getAppointment(appointmentId).then(
      (a) => live && setVisit(a),
      (e: unknown) => {
        if (!live) return;
        toast({ message: toRemoteError(e).message, tone: "danger" });
        confirmClosed();
      },
    );
    return () => {
      live = false;
    };
  }, [appointmentId, toast, confirmClosed]);

  useEffect(() => {
    // A draft that lacks what its step needs: nothing to open, the draft stays.
    if (confirming && !plan) confirmClosed();
  }, [confirming, plan, confirmClosed]);

  if (!plan) return null;

  if (plan.mode === "cancel") {
    return (
      <CancelAppointmentDialog
        appointment={visit}
        today={today}
        onClose={confirmClosed}
        cancel={cancelAppointment}
        onCancelled={() => confirmDone(plan.appointmentId)}
      />
    );
  }

  const ready = plan.mode === "book" || visit !== null;
  return (
    <ConfirmSlotSheet
      mode={plan.mode}
      doctor={plan.doctor}
      date={plan.date}
      today={today}
      // The sheet reads only startTime (and offers the server's alternatives if it was just taken).
      slot={ready ? { startTime: plan.startTime, endTime: plan.startTime } : null}
      from={plan.mode === "reschedule" && visit ? { date: visit.date, startTime: visit.startTime } : undefined}
      onClose={confirmClosed}
      submit={(input) =>
        plan.mode === "book"
          ? bookAppointment({ doctorId: plan.doctorId, date: plan.date, startTime: input.startTime, reason: input.reason })
          : rescheduleAppointment(plan.appointmentId, { date: plan.date, startTime: input.startTime })
      }
      onDone={(saved) => {
        toast({ message: plan.mode === "book" ? "Visit booked" : "Visit moved", tone: "success" });
        confirmDone(saved.id);
      }}
      // Nothing to refresh here: the sheet shows the server's alternatives itself.
      onSlotTaken={() => undefined}
    />
  );
}
