/* Approval rules for the staff sample store (plan 36a). They are pure: each function takes a state
and returns a new one, never changing its input. They touch only sample visits held in this store
and never call the real appointment API.

- A request expires 30 minutes after it is sent.
- Only an admin approves or rejects, and never a request they sent themselves.
- A decided or expired request takes no second decision.
- Approving a reschedule or a booking checks the slot again first.
- A booking (plan 36d) creates its sample visit only when approved, and exactly once.
- Rejecting never changes the visit. */
import { alternativesFor, clinicMinute, DATE_RE, freeSlots, inBookingWindow, TIME_RE, toMinutes } from "./slots.ts";
import type {
  Actor,
  ApprovalRequest,
  HistoryAction,
  RequestInput,
  RequestStatus,
  SampleVisit,
  Slot,
  StaffDemoState,
} from "./types.ts";

export const REQUEST_TTL_MINUTES = 30;

export type RuleCode =
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "NOT_PENDING"
  | "EXPIRED"
  | "VISIT_NOT_CHANGEABLE"
  | "DUPLICATE_REQUEST"
  | "SAME_TIME"
  | "OUTSIDE_WINDOW"
  | "SLOT_NOT_AVAILABLE"
  | "INVALID_INPUT"
  | "SELF_DECISION";

/** A refused action. `state` is set only when the refusal itself changed something (a request that turned out to be expired). */
export type Refusal = {
  ok: false;
  code: RuleCode;
  message: string;
  alternatives?: Slot[];
  state?: StaffDemoState;
};

export type Done<T = object> = { ok: true; state: StaffDemoState } & T;

const refuse = (code: RuleCode, message: string, extra: Partial<Refusal> = {}): Refusal => ({ ok: false, code, message, ...extra });

/* ---- Reading ----------------------------------------------------------------------------------- */

/** Statuses that keep a doctor's time taken. */
const HOLDS_TIME = new Set(["scheduled", "in_consultation", "completed", "no_show"]);

export function hasStarted(visit: Pick<SampleVisit, "date" | "startTime">, now: Date): boolean {
  const { date, minutes } = clinicMinute(now);
  return visit.date < date || (visit.date === date && toMinutes(visit.startTime) <= minutes);
}

export function isDue(request: ApprovalRequest, now: Date): boolean {
  return request.status === "pending" && now.getTime() >= Date.parse(request.expiresAt);
}

/** Free sample slots for a doctor on a date. `ignoreVisitId` frees that visit's own time (it is the one moving). */
export function sampleSlots(state: StaffDemoState, doctorId: string, date: string, now: Date, ignoreVisitId?: string): Slot[] {
  const doctor = state.doctors.find((d) => d.id === doctorId);
  if (!doctor) return [];
  // Plan 38e: a sample day off has no free times (the front-desk store has no days off, so it is unchanged).
  if ((state.daysOff?.[doctorId] ?? []).some((o) => o.startDate <= date && date <= o.endDate)) return [];
  const booked = state.visits.filter(
    (v) => v.doctorId === doctorId && v.date === date && v.id !== ignoreVisitId && HOLDS_TIME.has(v.status),
  );
  return freeSlots({ date, now, blocks: state.hours[doctorId] ?? [], slotMinutes: doctor.slotMinutes, booked });
}

export type RequestStats = Record<RequestStatus, number> & { total: number };

export function requestStats(state: StaffDemoState): RequestStats {
  const stats: RequestStats = { pending: 0, approved: 0, rejected: 0, expired: 0, total: 0 };
  for (const r of state.requests) {
    stats[r.status]++;
    stats.total++;
  }
  return stats;
}

/** Pending requests, oldest first (the order an admin should review them). */
export function pendingRequests(state: StaffDemoState): ApprovalRequest[] {
  return state.requests.filter((r) => r.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** One person's requests, newest first. */
export function requestsBy(state: StaffDemoState, userId: string): ApprovalRequest[] {
  return state.requests.filter((r) => r.requestedBy.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---- Writing helpers --------------------------------------------------------------------------- */

function addHistory(state: StaffDemoState, requestId: string, action: HistoryAction, actor: Actor | null, now: Date): StaffDemoState {
  return {
    ...state,
    seq: state.seq + 1,
    history: [...state.history, { id: `hist-${state.seq}`, requestId, action, at: now.toISOString(), actor }],
  };
}

function updateRequest(state: StaffDemoState, id: string, patch: Partial<ApprovalRequest>): StaffDemoState {
  return { ...state, requests: state.requests.map((r) => (r.id === id ? { ...r, ...patch } : r)) };
}

function updateVisit(state: StaffDemoState, id: string, patch: Partial<SampleVisit>): StaffDemoState {
  return { ...state, visits: state.visits.map((v) => (v.id === id ? { ...v, ...patch } : v)) };
}

/* ---- Doctor actions on sample visits (plan 38c) ----------------------------------------------------
Demo mode only. The Doctor workspace cancels or moves its own sample visits directly (no request,
no approval): plan 38, decision 1. Real appointments stay read-only for doctors. A visit must belong
to `doctorId`, be scheduled and not have started (clinic time). A reschedule checks the slot again. */

export type VisitResult = Done<{ visit: SampleVisit }> | Refusal;

function ownChangeableVisit(state: StaffDemoState, visitId: string, doctorId: string, now: Date): SampleVisit | Refusal {
  const visit = state.visits.find((v) => v.id === visitId);
  if (!visit || visit.doctorId !== doctorId) return refuse("NOT_FOUND", "That sample visit isn't one of yours.");
  if (visit.status !== "scheduled" || hasStarted(visit, now)) {
    return refuse("VISIT_NOT_CHANGEABLE", "Only a scheduled visit that hasn't started can be changed.");
  }
  return visit;
}

export function doctorCancelVisit(state: StaffDemoState, visitId: string, doctorId: string, now: Date): VisitResult {
  const visit = ownChangeableVisit(state, visitId, doctorId, now);
  if ("ok" in visit) return visit;
  const next = updateVisit(state, visit.id, { status: "cancelled" });
  return { ok: true, state: next, visit: next.visits.find((v) => v.id === visit.id)! };
}

export function doctorRescheduleVisit(
  state: StaffDemoState,
  visitId: string,
  doctorId: string,
  date: string,
  startTime: string,
  now: Date,
): VisitResult {
  const visit = ownChangeableVisit(state, visitId, doctorId, now);
  if ("ok" in visit) return visit;
  if (!DATE_RE.test(date) || !TIME_RE.test(startTime)) return refuse("INVALID_INPUT", "Pick a day and a time.");
  if (!inBookingWindow(date, now)) return refuse("OUTSIDE_WINDOW", "Pick a day from today up to 90 days ahead.");
  if (date === visit.date && startTime === visit.startTime) return refuse("SAME_TIME", "That is the visit's current time.");
  const slots = sampleSlots(state, doctorId, date, now, visit.id);
  const slot = slots.find((s) => s.startTime === startTime);
  if (!slot) return refuse("SLOT_NOT_AVAILABLE", "That time isn't free.", { alternatives: alternativesFor(slots, startTime) });
  const moved: SampleVisit = {
    ...visit,
    id: `visit-${state.seq}`,
    date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: "scheduled",
    rescheduledFrom: visit.id,
  };
  const next = updateVisit({ ...state, seq: state.seq + 1, visits: [...state.visits, moved] }, visit.id, { status: "rescheduled" });
  return { ok: true, state: next, visit: moved };
}

/* ---- Expiry ------------------------------------------------------------------------------------ */

/** Every pending request past its expiry becomes `expired`. Returns the same state object when nothing was due. */
export function expireDue(state: StaffDemoState, now: Date): Done<{ expired: string[] }> {
  const due = state.requests.filter((r) => isDue(r, now));
  let next = state;
  for (const r of due) {
    next = updateRequest(next, r.id, { status: "expired" });
    next = addHistory(next, r.id, "expired", null, now);
  }
  return { ok: true, state: next, expired: due.map((r) => r.id) };
}

/* ---- Submit ------------------------------------------------------------------------------------ */

export function submitRequest(
  state: StaffDemoState,
  input: RequestInput,
  actor: Actor,
  now: Date,
): Done<{ request: ApprovalRequest }> | Refusal {
  if (input.kind === "book") return submitBooking(state, input, actor, now);
  const visit = state.visits.find((v) => v.id === input.visitId);
  if (!visit) return refuse("NOT_FOUND", "That sample visit doesn't exist.");
  if (visit.status !== "scheduled" || hasStarted(visit, now)) {
    return refuse("VISIT_NOT_CHANGEABLE", "Only a scheduled visit that hasn't started can be changed.");
  }
  if (state.requests.some((r) => r.visitId === visit.id && r.status === "pending")) {
    return refuse("DUPLICATE_REQUEST", "This visit already has a request waiting for approval.");
  }

  let requested: ApprovalRequest["requested"] = null;
  if (input.kind === "reschedule") {
    if (!DATE_RE.test(input.date) || !TIME_RE.test(input.startTime)) return refuse("INVALID_INPUT", "Pick a valid day and time.");
    if (input.date === visit.date && input.startTime === visit.startTime) {
      return refuse("SAME_TIME", "Pick a different time from the current one.");
    }
    if (!inBookingWindow(input.date, now)) return refuse("OUTSIDE_WINDOW", "Pick a day from today up to 90 days ahead.");
    const slots = sampleSlots(state, visit.doctorId, input.date, now, visit.id);
    if (!slots.some((s) => s.startTime === input.startTime)) {
      return refuse("SLOT_NOT_AVAILABLE", "That time isn't free.", { alternatives: alternativesFor(slots, input.startTime) });
    }
    requested = { date: input.date, startTime: input.startTime };
  }

  return addRequest(state, { kind: input.kind, visitId: visit.id, requested, booking: null, reason: input.reason }, actor, now);
}

/** A booking request: the patient and doctor must exist and the time must be one of the doctor's free sample slots. */
function submitBooking(
  state: StaffDemoState,
  input: Extract<RequestInput, { kind: "book" }>,
  actor: Actor,
  now: Date,
): Done<{ request: ApprovalRequest }> | Refusal {
  if (!state.patients.some((p) => p.id === input.patientId)) return refuse("NOT_FOUND", "That sample patient doesn't exist.");
  if (!state.doctors.some((d) => d.id === input.doctorId)) return refuse("NOT_FOUND", "That sample doctor doesn't exist.");
  if (!DATE_RE.test(input.date) || !TIME_RE.test(input.startTime)) return refuse("INVALID_INPUT", "Pick a valid day and time.");
  if (!inBookingWindow(input.date, now)) return refuse("OUTSIDE_WINDOW", "Pick a day from today up to 90 days ahead.");
  const same = state.requests.some(
    (r) =>
      r.kind === "book" &&
      r.status === "pending" &&
      r.booking?.patientId === input.patientId &&
      r.booking.doctorId === input.doctorId &&
      r.requested?.date === input.date &&
      r.requested.startTime === input.startTime,
  );
  if (same) return refuse("DUPLICATE_REQUEST", "This booking is already waiting for approval.");
  const slots = sampleSlots(state, input.doctorId, input.date, now);
  if (!slots.some((s) => s.startTime === input.startTime)) {
    return refuse("SLOT_NOT_AVAILABLE", "That time isn't free.", { alternatives: alternativesFor(slots, input.startTime) });
  }
  return addRequest(
    state,
    {
      kind: "book",
      visitId: null,
      requested: { date: input.date, startTime: input.startTime },
      booking: { patientId: input.patientId, doctorId: input.doctorId },
      reason: input.reason,
    },
    actor,
    now,
  );
}

function addRequest(
  state: StaffDemoState,
  fields: Pick<ApprovalRequest, "kind" | "visitId" | "requested" | "booking"> & { reason?: string },
  actor: Actor,
  now: Date,
): Done<{ request: ApprovalRequest }> {
  const request: ApprovalRequest = {
    id: `req-${state.seq}`,
    kind: fields.kind,
    visitId: fields.visitId,
    requested: fields.requested,
    booking: fields.booking,
    reason: fields.reason?.trim() || null,
    requestedBy: actor,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + REQUEST_TTL_MINUTES * 60_000).toISOString(),
    status: "pending",
    decidedAt: null,
    decidedBy: null,
    note: null,
    resultVisitId: null,
  };
  const next = addHistory({ ...state, seq: state.seq + 1, requests: [...state.requests, request] }, request.id, "submitted", actor, now);
  return { ok: true, state: next, request };
}

/* ---- Decide ------------------------------------------------------------------------------------ */

/** Shared checks before approve or reject. An overdue request is marked expired and refused. */
function openRequest(state: StaffDemoState, id: string, actor: Actor, now: Date): { request: ApprovalRequest } | Refusal {
  if (actor.role !== "admin") return refuse("FORBIDDEN", "Only an admin can approve or reject requests.");
  const request = state.requests.find((r) => r.id === id);
  if (!request) return refuse("NOT_FOUND", "That request doesn't exist.");
  if (isDue(request, now)) {
    const expired = addHistory(updateRequest(state, id, { status: "expired" }), id, "expired", null, now);
    return refuse("EXPIRED", "This request expired before it was decided.", { state: expired });
  }
  if (request.status !== "pending") return refuse("NOT_PENDING", `This request is already ${request.status}.`);
  if (request.requestedBy.userId === actor.userId) {
    return refuse("SELF_DECISION", "You sent this request. Another admin must approve or reject it.");
  }
  return { request };
}

export function approve(state: StaffDemoState, id: string, actor: Actor, now: Date): Done<{ request: ApprovalRequest }> | Refusal {
  const open = openRequest(state, id, actor, now);
  if ("ok" in open) return open;
  const { request } = open;
  if (request.kind === "book") return approveBooking(state, request, actor, now);

  const visit = state.visits.find((v) => v.id === request.visitId);
  if (!visit || visit.status !== "scheduled" || hasStarted(visit, now)) {
    return refuse("VISIT_NOT_CHANGEABLE", "The visit can no longer be changed. Reject this request instead.");
  }

  const decided = { status: "approved" as const, decidedAt: now.toISOString(), decidedBy: actor };
  let next: StaffDemoState;

  if (request.kind === "cancel") {
    next = updateRequest(updateVisit(state, visit.id, { status: "cancelled" }), id, decided);
  } else {
    const target = request.requested!;
    // Check the slot again: it may have been taken since the request was sent.
    const slots = sampleSlots(state, visit.doctorId, target.date, now, visit.id);
    const slot = slots.find((s) => s.startTime === target.startTime);
    if (!slot) {
      return refuse("SLOT_NOT_AVAILABLE", "That time has been taken since the request was sent.", {
        alternatives: alternativesFor(slots, target.startTime),
      });
    }
    const moved: SampleVisit = {
      ...visit,
      id: `visit-${state.seq}`,
      date: target.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      status: "scheduled",
      rescheduledFrom: visit.id,
    };
    next = updateVisit({ ...state, seq: state.seq + 1, visits: [...state.visits, moved] }, visit.id, { status: "rescheduled" });
    next = updateRequest(next, id, { ...decided, resultVisitId: moved.id });
  }

  next = addHistory(next, id, "approved", actor, now);
  return { ok: true, state: next, request: next.requests.find((r) => r.id === id)! };
}

/** Approving a booking: check the slot again, then create the sample visit (once: the request is then no longer pending). */
function approveBooking(state: StaffDemoState, request: ApprovalRequest, actor: Actor, now: Date): Done<{ request: ApprovalRequest }> | Refusal {
  const booking = request.booking;
  const target = request.requested;
  if (!booking || !target || !state.patients.some((p) => p.id === booking.patientId)) {
    return refuse("NOT_FOUND", "The booking's patient or doctor no longer exists. Reject this request instead.");
  }
  const slots = sampleSlots(state, booking.doctorId, target.date, now);
  const slot = slots.find((s) => s.startTime === target.startTime);
  if (!slot) {
    return refuse("SLOT_NOT_AVAILABLE", "That time has been taken since the request was sent.", {
      alternatives: alternativesFor(slots, target.startTime),
    });
  }
  const visit: SampleVisit = {
    id: `visit-${state.seq}`,
    patientId: booking.patientId,
    doctorId: booking.doctorId,
    date: target.date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: "scheduled",
    reason: request.reason,
    rescheduledFrom: null,
  };
  let next: StaffDemoState = { ...state, seq: state.seq + 1, visits: [...state.visits, visit] };
  next = updateRequest(next, request.id, { status: "approved", decidedAt: now.toISOString(), decidedBy: actor, resultVisitId: visit.id });
  next = addHistory(next, request.id, "approved", actor, now);
  return { ok: true, state: next, request: next.requests.find((r) => r.id === request.id)! };
}

export function reject(
  state: StaffDemoState,
  id: string,
  actor: Actor,
  now: Date,
  note?: string,
): Done<{ request: ApprovalRequest }> | Refusal {
  const open = openRequest(state, id, actor, now);
  if ("ok" in open) return open;
  // The visit is left exactly as it was.
  let next = updateRequest(state, id, {
    status: "rejected",
    decidedAt: now.toISOString(),
    decidedBy: actor,
    note: note?.trim() || null,
  });
  next = addHistory(next, id, "rejected", actor, now);
  return { ok: true, state: next, request: next.requests.find((r) => r.id === id)! };
}
