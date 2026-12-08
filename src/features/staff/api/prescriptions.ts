import { authedRequest, query } from "@/shared/api/authed";

import type { Medicine, SavedPrescription } from "../lib/prescriptions";
import type { Pagination } from "./types";

/* Plan 48b/48c: the prescriptions API (`/api/v1/prescriptions`). Doctor only for writes; the server
checks that the visit is the doctor's own and that it may be edited now. Nothing is cached or
stored on the device. */

export type VisitPrescription = { prescription: SavedPrescription | null; canEdit?: boolean };

/** One own visit's saved prescription (null when nothing has been saved yet). */
export function getVisitPrescription(appointmentId: string): Promise<VisitPrescription> {
  return authedRequest<VisitPrescription>(`/api/v1/prescriptions/appointments/${encodeURIComponent(appointmentId)}`);
}

/** Explicit save: the whole list replaces what was saved before (one server transaction with its history row). */
export function saveVisitPrescription(appointmentId: string, medicines: Medicine[]): Promise<VisitPrescription> {
  return authedRequest<VisitPrescription>(`/api/v1/prescriptions/appointments/${encodeURIComponent(appointmentId)}`, {
    method: "POST",
    body: { medicines },
  });
}

/** Earlier prescriptions from this doctor's own visits with the patient, newest first. */
export function listPatientPrescriptions(patientId: string, page = 1, pageSize = 5): Promise<{ prescriptions: SavedPrescription[]; pagination: Pagination }> {
  return authedRequest(`/api/v1/prescriptions/patients/${encodeURIComponent(patientId)}${query({ page, pageSize })}`);
}
