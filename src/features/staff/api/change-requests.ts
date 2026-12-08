import { authedRequest, query } from "@/shared/api/authed";

import type { AppointmentStatus, ChangeRequestStatus, Pagination } from "../../patients/api/types";

export type { ChangeRequestStatus } from "../../patients/api/types";

/* Visit change requests for staff (plan 55c, backend 55b `/api/v1/change-requests`). Always the real
API: never the demo fixtures. The server checks the role and the owner on every call and decides
which transitions are allowed; these types mirror backend change-requests.{service,repository}.ts and
hold nothing it doesn't send. The reason is visible to admins and the requesting doctor only. */

export type ChangeRequestKind = "replace_doctor" | "reschedule";

/** Every POST step returns this; the screen refetches the detail for the rest. */
export type StepResult = { id: string; status: ChangeRequestStatus; appointmentId: string; resultAppointmentId: string | null };

export type ChangeRequestSummary = {
  id: string;
  status: ChangeRequestStatus;
  kind: ChangeRequestKind;
  isEmergency: boolean;
  createdAt: string;
  appointment: { id: string; date: string; startTime: string };
  doctor: { id: string; fullName: string };
  patientName: string;
  proposal: { doctorId: string; date: string; startTime: string; proposedAt: string } | null;
};

export type ChangeRequestsPage = { requests: ChangeRequestSummary[]; pagination: Pagination };

type DoctorRef = { id: string; fullName: string; specialization: string };

export type ChangeRequestEvent = {
  actorRole: string;
  fromStatus: string | null;
  toStatus: string;
  /** Admins only; null for the doctor. */
  note: string | null;
  details: unknown;
  createdAt: string;
};

/** GET /:id as an admin or the requesting doctor. */
export type ChangeRequestDetail = {
  id: string;
  status: ChangeRequestStatus;
  kind: ChangeRequestKind;
  isEmergency: boolean;
  reason: string;
  suggested: { date: string; startTime: string | null } | null;
  createdAt: string;
  review: { startedAt: string; byYou: boolean } | null;
  appointment: { id: string; date: string; startTime: string; endTime: string; status: AppointmentStatus };
  doctor: DoctorRef;
  patient: { id: string; fullName: string; age: number };
  proposal: { doctor: DoctorRef; date: string; startTime: string; endTime: string; proposedAt: string } | null;
  response: { method: "in_app" | "phone" | null; at: string } | null;
  decision: { at: string; note: string | null } | null;
  resultAppointmentId: string | null;
  events: ChangeRequestEvent[];
};

export type Slot = { startTime: string; endTime: string };

/** GET /:id/options: free times from the server's availability rules. Never computed in the app. */
export type ChangeRequestOptions = {
  date: string;
  timezone: string;
  original: { doctor: DoctorRef; slots: Slot[] };
  replacements: { doctor: DoctorRef; slots: Slot[] }[];
};

export type ChangeRequestsQuery = { status?: ChangeRequestStatus; emergency?: boolean; page: number; pageSize?: number };

const base = "/api/v1/change-requests";
const at = (id: string) => `${base}/${encodeURIComponent(id)}`;

async function step(path: string, body: Record<string, unknown>): Promise<StepResult> {
  return (await authedRequest<{ request: StepResult }>(path, { method: "POST", body })).request;
}

/** Trimmed note, or nothing: the server refuses an empty string. */
function withNote(body: Record<string, unknown>, note?: string) {
  const text = note?.trim();
  return text ? { ...body, note: text } : body;
}

/** Doctor: "I can't attend this visit". The visit must be the doctor's own, scheduled and upcoming. */
export function createChangeRequest(input: {
  appointmentId: string;
  kind: ChangeRequestKind;
  reason: string;
  isEmergency: boolean;
}): Promise<StepResult> {
  return step(base, { appointmentId: input.appointmentId, kind: input.kind, reason: input.reason.trim(), isEmergency: input.isEmergency });
}

export function listChangeRequests(q: ChangeRequestsQuery): Promise<ChangeRequestsPage> {
  return authedRequest<ChangeRequestsPage>(
    `${base}${query({
      status: q.status,
      emergency: q.emergency === undefined ? undefined : String(q.emergency),
      page: q.page,
      pageSize: q.pageSize,
    })}`,
  );
}

export async function getChangeRequest(id: string): Promise<ChangeRequestDetail> {
  return (await authedRequest<{ request: ChangeRequestDetail }>(at(id))).request;
}

/** Admin: free times for the original doctor and eligible replacements on one day. */
export function getChangeRequestOptions(id: string, date: string): Promise<ChangeRequestOptions> {
  return authedRequest<ChangeRequestOptions>(`${at(id)}/options${query({ date })}`);
}

export function startReview(id: string): Promise<StepResult> {
  return step(`${at(id)}/review`, {});
}

export function proposeChange(id: string, input: { doctorId: string; date: string; startTime: string; note?: string }): Promise<StepResult> {
  return step(`${at(id)}/propose`, withNote({ doctorId: input.doctorId, date: input.date, startTime: input.startTime }, input.note));
}

export function pullBackProposal(id: string, note?: string): Promise<StepResult> {
  return step(`${at(id)}/pull-back`, withNote({}, note));
}

/** Admin. The note is required by the server. */
export function rejectChangeRequest(id: string, note: string): Promise<StepResult> {
  return step(`${at(id)}/reject`, { note: note.trim() });
}

/** Doctor: only before a proposal was sent. */
export function withdrawChangeRequest(id: string): Promise<StepResult> {
  return step(`${at(id)}/withdraw`, {});
}

/** Admin or receptionist: records the patient's answer given by phone. */
export function recordPhoneAnswer(id: string, answer: "confirm" | "decline", note?: string): Promise<StepResult> {
  return step(`${at(id)}/${answer}`, withNote({ method: "phone" }, note));
}
