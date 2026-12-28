import { authedRequest } from "@/shared/api/authed";

import type { PatientAnswer, PatientSummaryResponse } from "../lib/patient-summary";

/* Plan 39e: `POST /api/v1/patients/:id/ai-summary`, doctor only. The patient comes only from the
path; the server checks the doctor cares for them, picks the data, asks the AI and audits the
request. Nothing is sent in the body and nothing is saved on the device. */
export async function requestPatientSummary(id: string): Promise<PatientSummaryResponse> {
  return authedRequest<PatientSummaryResponse>(`/api/v1/patients/${encodeURIComponent(id)}/ai-summary`, { method: "POST" });
}

/* Plan 99: `POST /api/v1/patients/:id/ai-question`, doctor only, and only where the server offers questions
(`questions` in the summary response). `previous` holds the doctor's own earlier questions, never an answer. */
export async function askAboutPatient(id: string, question: string, previous: string[]): Promise<{ answer: PatientAnswer; notice: string }> {
  return authedRequest(`/api/v1/patients/${encodeURIComponent(id)}/ai-question`, { method: "POST", body: { question, ...(previous.length > 0 ? { previous } : {}) } });
}
