import { authedRequest, query } from "@/shared/api/authed";

import type { PatientPrescription } from "../lib/prescriptions";
import type { Pagination } from "./types";

/* Plan 48d: the patient's own saved prescriptions. Read only. The server returns only visits whose
patient is this login (anything else is "not found"), and only prescriptions a doctor explicitly
saved. Nothing is cached or stored on the device. */

export type { PatientPrescription };
export type MyPrescriptionsPage = { prescriptions: PatientPrescription[]; pagination: Pagination };

/** Own saved prescriptions, newest visit first. */
export function listMyPrescriptions(params: { page?: number; pageSize?: number } = {}): Promise<MyPrescriptionsPage> {
  return authedRequest<MyPrescriptionsPage>(`/api/v1/prescriptions/mine${query({ page: params.page, pageSize: params.pageSize })}`);
}

/** One own visit's saved prescription, or null when the doctor hasn't saved one. */
export async function getMyVisitPrescription(appointmentId: string): Promise<PatientPrescription | null> {
  const { prescription } = await authedRequest<{ prescription: PatientPrescription | null }>(
    `/api/v1/prescriptions/appointments/${encodeURIComponent(appointmentId)}`,
  );
  return prescription;
}
