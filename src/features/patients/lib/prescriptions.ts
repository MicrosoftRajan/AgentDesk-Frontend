/* Plan 48d: pure helpers for the patient's prescriptions. No imports beyond clinic time, so they are
unit-tested with node:test. The types mirror what GET /api/v1/prescriptions/* returns to a patient,
field for field: saved data only (no drafts exist on the server), no medical notes, no edit flag. */
import { clinicNow, formatVisit } from "./clinic-time.ts";

export type PatientVisitStatus = "scheduled" | "in_consultation" | "completed" | "cancelled" | "no_show" | "rescheduled";

export type PatientMedicine = {
  medicine: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions: string | null;
};

export type PatientPrescription = {
  appointmentId: string;
  visit: { date: string; startTime: string; endTime: string; status: PatientVisitStatus };
  doctor: { fullName: string; specialization: string };
  savedAt: string;
  medicines: PatientMedicine[];
};

export const NO_MEDICINES = "No medicines prescribed at this visit.";

/** A doctor can save a prescription only once the consultation has started, so the visit page asks
 * for one only in these states. Any other visit never has one, so it shows no section at all. */
export function showsPrescription(status: PatientVisitStatus): boolean {
  return status === "in_consultation" || status === "completed";
}

/** The two lines of one medicine: "Paracetamol · 500 mg" and "Twice a day · 5 days · After food". */
export function medicineLines(m: PatientMedicine): { title: string; detail: string } {
  const detail = [m.frequency, m.duration, m.instructions].filter((part): part is string => !!part && part.trim() !== "");
  return { title: `${m.medicine} · ${m.dose}`, detail: detail.join(" · ") };
}

/** "Saved Today · 10:42 AM", in clinic time (India). */
export function savedLabel(iso: string, today: string): string {
  const c = clinicNow(new Date(iso));
  return `Saved ${formatVisit(c.date, `${c.hour}:${c.minute}`, today)}`;
}
