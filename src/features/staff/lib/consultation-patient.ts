/* Plan 48c (Q1): the patient record as the visit screen's Medical record card needs it. Pure, unit-tested.

This and api/consultation.ts are the ONLY places in the Doctor workspace that keep medical notes, by
an allow-list. The rest of the workspace (DoctorPatientScreen, the patient list) still drops them
(plan 38, decision 5). The server sends notes only to a doctor who cares for the patient. */

export type ConsultationPatient = {
  id: string;
  fullName: string;
  dateOfBirth: string;
  gender: "male" | "female" | "other" | null;
  /** null when nothing is recorded. */
  medicalNotes: string | null;
};

/** Keeps exactly these fields; phone, email, address and anything else are dropped. */
export function toConsultationPatient(raw: Record<string, unknown>): ConsultationPatient {
  const gender = raw.gender === "male" || raw.gender === "female" || raw.gender === "other" ? raw.gender : null;
  return {
    id: String(raw.id),
    fullName: String(raw.fullName),
    dateOfBirth: String(raw.dateOfBirth),
    gender,
    medicalNotes: typeof raw.medicalNotes === "string" && raw.medicalNotes.trim() ? raw.medicalNotes : null,
  };
}
