/* Pure helpers for the Doctor appointment screens (plan 38c). Unit-tested. */
import type { SampleVisit, StaffDemoState } from "../demo/types.ts";
import { hasStarted } from "../demo/rules.ts";
import { parseFilters, type AppointmentFilters } from "./appointment-filters.ts";

/**
 * The URL filters for a doctor. A `doctor` value in the URL is always dropped: the server already
 * limits a doctor to their own visits, and the screen never offers a doctor filter.
 */
export function doctorFilters(params: Record<string, string | string[] | undefined>): AppointmentFilters {
  return { ...parseFilters(params), doctorId: null };
}

export type SampleVisitRow = { visit: SampleVisit; patientName: string };

/** The sample doctor's visits, soonest first, with the patient's sample name. */
export function sampleVisitRows(state: StaffDemoState, doctorId: string): SampleVisitRow[] {
  return state.visits
    .filter((v) => v.doctorId === doctorId)
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .map((visit) => ({ visit, patientName: state.patients.find((p) => p.id === visit.patientId)?.fullName ?? "Sample patient" }));
}

/** Cancel and Reschedule are offered only for a scheduled sample visit that hasn't started (clinic time). */
export function canChangeSample(visit: Pick<SampleVisit, "status" | "date" | "startTime">, now: Date): boolean {
  return visit.status === "scheduled" && !hasStarted(visit, now);
}
