import { authedRequest, query } from "@/shared/api/authed";

import type { MedicalRecord } from "../../patients/lib/records";
import type { Pagination } from "./types";

/* Plan 49d: a doctor's read-only view of a patient's uploaded files (`/api/v1/medical-records`).
The server answers only for a doctor who cares for the patient, and only with finished uploads.
Nothing is cached or stored on the device; a file link is opened at once and never kept. */

export type PatientRecordsPage = { records: MedicalRecord[]; pagination: Pagination };

/** The patient's uploaded files, newest first. 404 when this doctor doesn't care for the patient. */
export function listPatientRecords(patientId: string, page = 1, pageSize = 20): Promise<PatientRecordsPage> {
  return authedRequest<PatientRecordsPage>(`/api/v1/medical-records/patients/${encodeURIComponent(patientId)}${query({ page, pageSize })}`);
}

/** A link that works for a few minutes. Open it straight away; never store it. */
export function getPatientRecordLink(id: string): Promise<{ url: string; expiresInSeconds: number }> {
  return authedRequest(`/api/v1/medical-records/${encodeURIComponent(id)}/file`);
}
