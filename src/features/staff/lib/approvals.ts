/* View helpers for the Admin Approval Center (plan 36b). Pure, so they are unit-tested.

They read the staff sample store's state. They import only its types and its pure rules, never its
sample data. Times are clinic time (Asia/Kolkata). */
import { clinicNow, formatTime, formatVisit } from "../../patients/lib/clinic-time.ts";
import { isDue, pendingRequests, sampleSlots, type Refusal, type RuleCode } from "../demo/rules.ts";
import type { Actor, ApprovalRequest, HistoryAction, RequestKind, RequestStatus, StaffDemoState } from "../demo/types.ts";

/* ---- Labels ------------------------------------------------------------------------------------ */

export const KIND_LABELS: Record<RequestKind, string> = { cancel: "Cancellation", reschedule: "Reschedule", book: "Booking" };

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

/** Who did something, as the viewer reads it: "you", "a receptionist" or "another admin". */
export function whoLabel(actor: Actor, viewer: Actor): string {
  if (actor.userId === viewer.userId) return "you";
  return actor.role === "receptionist" ? "a receptionist" : "another admin";
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---- Filters ----------------------------------------------------------------------------------- */

export type ApprovalFilter = RequestStatus | "all";

export const APPROVAL_FILTERS: readonly { key: ApprovalFilter; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "expired", label: "Expired" },
  { key: "all", label: "All" },
];

/** Only a known filter value is accepted (it comes from the URL); anything else means "pending". */
export function parseApprovalFilter(value: unknown): ApprovalFilter {
  return APPROVAL_FILTERS.some((f) => f.key === value) ? (value as ApprovalFilter) : "pending";
}

const newestFirst = (a: ApprovalRequest, b: ApprovalRequest) =>
  (b.decidedAt ?? b.createdAt).localeCompare(a.decidedAt ?? a.createdAt);

/** Pending: oldest first (review order). Everything else: most recent activity first. */
export function filterRequests(state: StaffDemoState, filter: ApprovalFilter): ApprovalRequest[] {
  if (filter === "pending") return pendingRequests(state);
  const rows = filter === "all" ? [...state.requests] : state.requests.filter((r) => r.status === filter);
  return rows.sort(newestFirst);
}

/* ---- One request ------------------------------------------------------------------------------- */

export type BlockedReason = "not-admin" | "expired" | "decided" | "own" | null;

export type RequestView = {
  id: string;
  kind: RequestKind;
  status: RequestStatus;
  /** dateOfBirth is null for a real card (plan 70e): the card carries the name only. */
  patient: { id: string; fullName: string; dateOfBirth: string | null } | null;
  doctor: { id: string; fullName: string; specialization: string } | null;
  /** endTime and status are null for a real card (plan 70e), which carries the visit's time only. */
  original: { date: string; startTime: string; endTime: string | null; status: string | null } | null;
  requested: { date: string; startTime: string } | null;
  reason: string | null;
  note: string | null;
  /** "You", "A receptionist" or "Another admin". */
  requestedByLabel: string;
  decidedByLabel: string | null;
  createdAt: string;
  expiresAt: string;
  decidedAt: string | null;
  /** Milliseconds left for a pending request (0 once due); null once decided or expired. */
  expiresInMs: number | null;
  canDecide: boolean;
  blockedReason: BlockedReason;
  /** For a pending reschedule or booking: is the requested time still free right now? */
  slotStillFree: boolean | null;
  /** After an approved reschedule or booking: the new visit's time. */
  resultVisit: { date: string; startTime: string; endTime: string } | null;
};

export function blockedReason(request: ApprovalRequest, viewer: Actor, now: Date): BlockedReason {
  if (viewer.role !== "admin") return "not-admin";
  if (request.status === "expired" || isDue(request, now)) return "expired";
  if (request.status !== "pending") return "decided";
  if (request.requestedBy.userId === viewer.userId) return "own";
  return null;
}

export function toRequestView(state: StaffDemoState, request: ApprovalRequest, viewer: Actor, now: Date): RequestView {
  const visit = request.visitId ? (state.visits.find((v) => v.id === request.visitId) ?? null) : null;
  // A booking has no visit yet: its patient and doctor come from the request (plan 36d).
  const patientId = visit?.patientId ?? request.booking?.patientId;
  const doctorId = visit?.doctorId ?? request.booking?.doctorId;
  const patient = patientId ? (state.patients.find((p) => p.id === patientId) ?? null) : null;
  const doctor = doctorId ? (state.doctors.find((d) => d.id === doctorId) ?? null) : null;
  const result = request.resultVisitId ? state.visits.find((v) => v.id === request.resultVisitId) : undefined;
  const blocked = blockedReason(request, viewer, now);
  const pending = request.status === "pending";

  let slotStillFree: boolean | null = null;
  if (pending && request.kind === "reschedule" && request.requested && visit) {
    const target = request.requested;
    slotStillFree = sampleSlots(state, visit.doctorId, target.date, now, visit.id).some((s) => s.startTime === target.startTime);
  } else if (pending && request.kind === "book" && request.requested && request.booking) {
    const target = request.requested;
    slotStillFree = sampleSlots(state, request.booking.doctorId, target.date, now).some((s) => s.startTime === target.startTime);
  }

  return {
    id: request.id,
    kind: request.kind,
    status: request.status,
    patient: patient ? { id: patient.id, fullName: patient.fullName, dateOfBirth: patient.dateOfBirth } : null,
    doctor: doctor ? { id: doctor.id, fullName: doctor.fullName, specialization: doctor.specialization } : null,
    original: visit ? { date: visit.date, startTime: visit.startTime, endTime: visit.endTime, status: visit.status } : null,
    requested: request.requested,
    reason: request.reason,
    note: request.note,
    requestedByLabel: capitalize(whoLabel(request.requestedBy, viewer)),
    decidedByLabel: request.decidedBy ? capitalize(whoLabel(request.decidedBy, viewer)) : null,
    createdAt: request.createdAt,
    expiresAt: request.expiresAt,
    decidedAt: request.decidedAt,
    expiresInMs: pending ? Math.max(0, Date.parse(request.expiresAt) - now.getTime()) : null,
    canDecide: blocked === null,
    blockedReason: blocked,
    slotStillFree,
    resultVisit: result ? { date: result.date, startTime: result.startTime, endTime: result.endTime } : null,
  };
}

/** The question in the Approve dialog. */
export function approveQuestion(view: RequestView, today: string): string {
  const who = view.patient?.fullName ?? "this patient";
  const doctor = view.doctor ? ` with ${view.doctor.fullName}` : "";
  const from = view.original ? formatVisit(view.original.date, view.original.startTime, today) : "the booked time";
  if (view.kind === "cancel") return `Cancel ${who}'s visit${doctor} on ${from}?`;
  const to = view.requested ? formatVisit(view.requested.date, view.requested.startTime, today) : "the requested time";
  if (view.kind === "book") return `Book ${who}${doctor} on ${to}?`;
  return `Move ${who}'s visit${doctor} from ${from} to ${to}?`;
}

/* ---- Expiry ------------------------------------------------------------------------------------ */

export const URGENT_MS = 5 * 60_000;

export function expiryLabel(ms: number): { text: string; urgent: boolean } {
  if (ms <= 0) return { text: "Expired", urgent: true };
  if (ms < 60_000) return { text: "Expires in under a minute", urgent: true };
  return { text: `Expires in ${Math.floor(ms / 60_000)} min`, urgent: ms < URGENT_MS };
}

/** "Today · 10:05 AM" for an ISO instant, in clinic time. */
export function formatInstant(iso: string, today: string): string {
  const c = clinicNow(new Date(iso));
  return formatVisit(c.date, `${String(c.hour).padStart(2, "0")}:${String(c.minute).padStart(2, "0")}`, today);
}

/* ---- History ----------------------------------------------------------------------------------- */

export type HistoryView = { id: string; requestId: string; action: HistoryAction; at: string; label: string };

const VERBS: Record<Exclude<HistoryAction, "expired">, string> = { submitted: "Sent", approved: "Approved", rejected: "Rejected" };

function toHistoryView(entry: StaffDemoState["history"][number], viewer: Actor): HistoryView {
  const label =
    entry.action === "expired" || !entry.actor
      ? "Expired automatically"
      : `${VERBS[entry.action as Exclude<HistoryAction, "expired">]} by ${whoLabel(entry.actor, viewer)}`;
  return { id: entry.id, requestId: entry.requestId, action: entry.action, at: entry.at, label };
}

/** One request's timeline, oldest first. */
export function historyFor(state: StaffDemoState, requestId: string, viewer: Actor): HistoryView[] {
  return state.history
    .filter((h) => h.requestId === requestId)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((h) => toHistoryView(h, viewer));
}

/** Every request's activity, newest first. */
export function recentHistory(state: StaffDemoState, viewer: Actor, limit = 50): HistoryView[] {
  return [...state.history]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, limit)
    .map((h) => toHistoryView(h, viewer));
}

/* ---- Refusals ---------------------------------------------------------------------------------- */

const REFUSALS: Record<RuleCode, string> = {
  FORBIDDEN: "Only an admin can approve or reject requests.",
  NOT_FOUND: "This request no longer exists.",
  NOT_PENDING: "This request has already been decided.",
  EXPIRED: "This request expired before it was decided.",
  VISIT_NOT_CHANGEABLE: "The visit can no longer be changed. Reject this request instead.",
  DUPLICATE_REQUEST: "This visit already has a request waiting for approval.",
  SAME_TIME: "Pick a different time from the current one.",
  OUTSIDE_WINDOW: "Pick a day from today up to 90 days ahead.",
  SLOT_NOT_AVAILABLE: "That time is no longer free.",
  INVALID_INPUT: "Pick a valid day and time.",
  SELF_DECISION: "You sent this request. Another admin must approve or reject it.",
};

/** Staff-facing text for a refused action. A taken slot also lists nearby free times, and says what
to do next: the admin rejects (default), the person sending the request picks another time. */
export function refusalMessage(refusal: Pick<Refusal, "code" | "alternatives">, audience: "admin" | "requester" = "admin"): string {
  const base = REFUSALS[refusal.code];
  if (refusal.code !== "SLOT_NOT_AVAILABLE") return base;
  const alts = (refusal.alternatives ?? []).map((a) => formatTime(a.startTime));
  const nearby = alts.length > 0 ? ` Free nearby: ${alts.join(", ")}.` : "";
  const next = audience === "admin" ? " Reject this request so the front desk can send a new time." : " Pick another time.";
  return `${base}${nearby}${next}`;
}
