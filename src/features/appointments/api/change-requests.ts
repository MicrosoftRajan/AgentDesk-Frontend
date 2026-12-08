import { authedRequest } from "@/shared/api/authed";

import type { ChangeRequestStatus } from "../../patients/api/types";

/* Plan 55c: the patient's answer to a clinic proposal (backend 55b). Always the real API, never the
demo fixtures: demo visits never carry a proposal. The patient sends no `method` (the server records
"in the app" and refuses the field), and reads nothing else from /change-requests: the visit's own
`pendingChange` already says what is proposed, without the doctor's reason. */

export type ProposalAnswer = { id: string; status: ChangeRequestStatus; appointmentId: string; resultAppointmentId: string | null };

const path = (requestId: string, step: "confirm" | "decline") => `/api/v1/change-requests/${encodeURIComponent(requestId)}/${step}`;

/** Moves the visit to the proposed doctor and time. Returns the new visit's id as `resultAppointmentId`. */
export async function acceptProposal(requestId: string): Promise<ProposalAnswer> {
  return (await authedRequest<{ request: ProposalAnswer }>(path(requestId, "confirm"), { method: "POST", body: {} })).request;
}

/** Keeps the visit as it is; the clinic looks for another option. */
export async function declineProposal(requestId: string): Promise<ProposalAnswer> {
  return (await authedRequest<{ request: ProposalAnswer }>(path(requestId, "decline"), { method: "POST", body: {} })).request;
}
