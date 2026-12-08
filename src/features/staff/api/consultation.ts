import { authedRequest } from "@/shared/api/authed";

import { toConsultationPatient, type ConsultationPatient } from "../lib/consultation-patient";

/* Plan 48c (Q1): read and edit the patient's medical notes for the visit screen. Doctor only on the
server (care rule), which lets a doctor change only the notes. Nothing is cached or stored. */

export type { ConsultationPatient };

export async function getConsultationPatient(id: string): Promise<ConsultationPatient> {
  const { patient } = await authedRequest<{ patient: Record<string, unknown> }>(`/api/v1/patients/${encodeURIComponent(id)}`);
  return toConsultationPatient(patient);
}

/** `PATCH /patients/:id` with only `medicalNotes` (the server refuses anything else from a doctor). Blank clears them. */
export async function saveMedicalNotes(id: string, notes: string): Promise<ConsultationPatient> {
  const trimmed = notes.trim();
  const { patient } = await authedRequest<{ patient: Record<string, unknown> }>(`/api/v1/patients/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: { medicalNotes: trimmed ? trimmed : null },
  });
  return toConsultationPatient(patient);
}
