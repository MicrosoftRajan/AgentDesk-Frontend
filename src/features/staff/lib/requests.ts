/* View helpers for receptionist requests (plan 36c). Pure, so they are unit-tested.

They read the shared staff sample store. Every rule (duplicates, expiry, free slots, ownership of
decisions) stays in demo/rules.ts. These helpers only decide what the screen offers, and the store
checks everything again when a request is sent. */
import { formatVisit } from "../../patients/lib/clinic-time.ts";
import { hasStarted, requestsBy, sampleSlots } from "../demo/rules.ts";
import type { ApprovalRequest, RequestKind, SampleVisit, Slot, StaffDemoState } from "../demo/types.ts";
import { filterRequests, type ApprovalFilter } from "./approvals.ts";

export const REASON_MAX = 200;

export type EligibleVisit = {
  visit: SampleVisit;
  patientName: string;
  doctorName: string;
  specialization: string;
};

/** Visits a request can be sent for: scheduled, not started, and without a pending request. */
export function eligibleVisits(state: StaffDemoState, now: Date): EligibleVisit[] {
  const pending = new Set(state.requests.filter((r) => r.status === "pending" && r.visitId).map((r) => r.visitId));
  return state.visits
    .filter((v) => v.status === "scheduled" && !hasStarted(v, now) && !pending.has(v.id))
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    .map((visit) => {
      const doctor = state.doctors.find((d) => d.id === visit.doctorId);
      return {
        visit,
        patientName: state.patients.find((p) => p.id === visit.patientId)?.fullName ?? "Unknown patient",
        doctorName: doctor?.fullName ?? "Unknown doctor",
        specialization: doctor?.specialization ?? "",
      };
    });
}

/** Only this person's requests (strict ownership), using the same order and filters as the Approval Center. */
export function myRequests(state: StaffDemoState, userId: string, filter: ApprovalFilter): ApprovalRequest[] {
  const mine = new Set(requestsBy(state, userId).map((r) => r.id));
  return filterRequests(state, filter).filter((r) => mine.has(r.id));
}

/** One of this person's requests, or null. Someone else's request is treated as not found. */
export function ownRequest(state: StaffDemoState, userId: string, id: string): ApprovalRequest | null {
  const r = state.requests.find((x) => x.id === id);
  return r && r.requestedBy.userId === userId ? r : null;
}

export type RequestCounts = { pending: number; approved: number; rejected: number; expired: number; total: number };

export function myRequestCounts(state: StaffDemoState, userId: string): RequestCounts {
  const counts: RequestCounts = { pending: 0, approved: 0, rejected: 0, expired: 0, total: 0 };
  for (const r of requestsBy(state, userId)) {
    counts[r.status]++;
    counts.total++;
  }
  return counts;
}

/** Free sample times for moving a visit: that doctor's free slots, without the visit's own current time. */
export function rescheduleSlots(state: StaffDemoState, visit: SampleVisit, date: string, now: Date): Slot[] {
  return sampleSlots(state, visit.doctorId, date, now, visit.id).filter(
    (s) => !(date === visit.date && s.startTime === visit.startTime),
  );
}

/** The confirmation question before a request is sent. It says "ask", never "done". */
export function requestSummary(
  item: EligibleVisit,
  kind: RequestKind,
  today: string,
  target?: { date: string; startTime: string },
): string {
  const from = formatVisit(item.visit.date, item.visit.startTime, today);
  if (kind === "cancel") return `Ask an admin to cancel ${item.patientName}'s visit with ${item.doctorName} on ${from}?`;
  const to = target ? formatVisit(target.date, target.startTime, today) : "the new time";
  return `Ask an admin to move ${item.patientName}'s visit with ${item.doctorName} from ${from} to ${to}?`;
}

/** Only a known kind from the URL; anything else means none chosen yet. */
export function parseRequestKind(value: unknown): Exclude<RequestKind, "book"> | null {
  return value === "cancel" || value === "reschedule" ? value : null;
}
