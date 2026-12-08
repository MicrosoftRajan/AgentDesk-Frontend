/* Plan 48c (Q4): the sample consultation. Development demo mode only, Doctor sample store only.
The same rules as the server, applied to sample visits in memory: nothing is sent to the server,
stored on the device, or shown to any real patient. Pure, unit-tested. */
import { clinicNow } from "../../patients/lib/clinic-time.ts";
import { consultationPhase, FIELD_MAX, INSTRUCTIONS_MAX, MAX_MEDICINES } from "../lib/prescriptions.ts";
import type { Done, Refusal } from "./rules.ts";
import type { SampleMedicine, SampleVisit, StaffDemoState } from "./types.ts";

export type SampleVisitResult = (Done & { visit: SampleVisit }) | Refusal;

const refuse = (code: Refusal["code"], message: string): Refusal => ({ ok: false, code, message });

function ownVisit(state: StaffDemoState, visitId: string, doctorId: string): SampleVisit | Refusal {
  const visit = state.visits.find((v) => v.id === visitId);
  if (!visit || visit.doctorId !== doctorId) return refuse("NOT_FOUND", "That sample visit isn't one of yours.");
  return visit;
}

/** Start: a scheduled sample visit today. Complete: one in consultation, today or earlier (as the server). */
export function setSampleVisitStatus(
  state: StaffDemoState,
  visitId: string,
  doctorId: string,
  target: "in_consultation" | "completed",
  now: Date,
): SampleVisitResult {
  const visit = ownVisit(state, visitId, doctorId);
  if ("ok" in visit) return visit;
  const today = clinicNow(now).date;
  if (target === "in_consultation") {
    if (visit.status !== "scheduled") return refuse("VISIT_NOT_CHANGEABLE", "Only a scheduled visit can be started.");
    if (visit.date !== today) return refuse("VISIT_NOT_CHANGEABLE", "Only today's visits can be started.");
  } else {
    if (visit.status !== "in_consultation") return refuse("VISIT_NOT_CHANGEABLE", "Start the consultation before marking it completed.");
    if (visit.date > today) return refuse("VISIT_NOT_CHANGEABLE", "This visit is on a later day.");
  }
  const next: StaffDemoState = { ...state, visits: state.visits.map((v) => (v.id === visit.id ? { ...v, status: target } : v)) };
  return { ok: true, state: next, visit: next.visits.find((v) => v.id === visit.id)! };
}

const tooLong = (m: SampleMedicine) =>
  [m.medicine, m.dose, m.frequency, m.duration].some((f) => f.trim().length === 0 || f.trim().length > FIELD_MAX) ||
  (m.instructions !== null && m.instructions.trim().length > INSTRUCTIONS_MAX);

/** Saves the whole sample list, while the sample consultation may be edited (same rule as the server). */
export function saveSamplePrescription(
  state: StaffDemoState,
  visitId: string,
  doctorId: string,
  medicines: readonly SampleMedicine[],
  now: Date,
): Done | Refusal {
  const visit = ownVisit(state, visitId, doctorId);
  if ("ok" in visit) return visit;
  if (consultationPhase(visit, clinicNow(now).date) !== "editable") {
    return refuse("VISIT_NOT_CHANGEABLE", "This sample prescription can't be changed now.");
  }
  if (medicines.length > MAX_MEDICINES || medicines.some(tooLong)) return refuse("INVALID_INPUT", "Check each medicine's details.");
  const saved = { savedAt: now.toISOString(), medicines: medicines.map((m) => ({ ...m })) };
  return { ok: true, state: { ...state, prescriptions: { ...(state.prescriptions ?? {}), [visit.id]: saved } } };
}
