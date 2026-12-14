/* Plan 70g (Q2): what a patient's draft opens when they tap Confirm. Pure, so node tests can import it.
Booking and moving open the existing ConfirmSlotSheet (the same sheet, API and error messages as
the manual flow); cancelling opens the existing CancelAppointmentDialog. Nothing here changes a
record: only the sheet's or dialog's own button does, through the appointment API. */
import type { ServerDraft } from "../../../shared/assistant/live/types.ts";

export type ConfirmPlan =
  | { mode: "book"; doctorId: string; doctor: { fullName: string; specialization: string }; date: string; startTime: string }
  | { mode: "reschedule"; appointmentId: string; doctor: { fullName: string; specialization: string }; date: string; startTime: string }
  | { mode: "cancel"; appointmentId: string };

/** null when the draft lacks what its step needs (then the screen shows nothing and the draft stays). */
export function confirmPlan(draft: ServerDraft): ConfirmPlan | null {
  const doctor = { fullName: draft.doctor.name, specialization: draft.doctor.specialization };
  if (draft.action === "book") return { mode: "book", doctorId: draft.doctor.id, doctor, date: draft.date, startTime: draft.startTime };
  if (!draft.appointmentId) return null;
  if (draft.action === "reschedule") return { mode: "reschedule", appointmentId: draft.appointmentId, doctor, date: draft.date, startTime: draft.startTime };
  return { mode: "cancel", appointmentId: draft.appointmentId };
}

/** Fixed example messages for the empty conversation: no names, no records (plan 70g §2;
plan 71 added the reschedule line). The "Try asking" cards (shared/assistant/starters.ts) send these. */
export const PATIENT_SUGGESTIONS = ["Find a cardiologist", "Book a visit for tomorrow", "Show my upcoming visits", "Reschedule my next visit"] as const;
