import { authedRequest } from "@/shared/api/authed";

import type { PatientSummaryResponse } from "../lib/patient-summary";

/* Plan 39e: `POST /api/v1/patients/:id/ai-summary`, doctor only. The patient comes only from the
path; the server checks the doctor cares for them, picks the data, calls Cohere and audits the
request. Nothing is sent in the body and nothing is saved on the device. */
export async function requestPatientSummary(id: string): Promise<PatientSummaryResponse> {
  return authedRequest<PatientSummaryResponse>(`/api/v1/patients/${encodeURIComponent(id)}/ai-summary`, { method: "POST" });
}
