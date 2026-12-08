import { authedRequest, query } from "@/shared/api/authed";

import type { Gender, PatientChanges, PatientDetails } from "../../patients/api/profile";
import { toStaffPatient, type StaffPatient } from "../lib/patients";
import type { AppointmentStatus, Pagination, PatientsPage } from "./types";

export type { StaffPatient };

/* Patient records for the front desk (plan 35c). Always the real API, never demo fixtures.
The server lets admins and receptionists search, open, register and edit demographics. Admin
responses also carry medical notes; toStaffPatient drops them here so no staff screen can show them. */

export type { Gender, PatientChanges, PatientDetails };

export type PatientSort = "name" | "createdAt";

export function listPatients(q: { q?: string; sort: PatientSort; page: number; pageSize: number }): Promise<PatientsPage> {
  return authedRequest<PatientsPage>(
    `/api/v1/patients${query({ q: q.q, sort: q.sort, order: q.sort === "createdAt" ? "desc" : "asc", page: q.page, pageSize: q.pageSize })}`,
  );
}

type RawPatient = StaffPatient & Record<string, unknown>;

export async function getPatient(id: string): Promise<StaffPatient> {
  const { patient } = await authedRequest<{ patient: RawPatient }>(`/api/v1/patients/${encodeURIComponent(id)}`);
  return toStaffPatient(patient);
}

/** Registers a desk patient (no app login). Empty optional fields are left out. */
export async function registerPatient(details: PatientDetails): Promise<StaffPatient> {
  const body: Record<string, string> = {
    fullName: details.fullName,
    phone: details.phone,
    dateOfBirth: details.dateOfBirth,
    gender: details.gender,
  };
  if (details.email) body.email = details.email;
  if (details.address) body.address = details.address;
  const { patient } = await authedRequest<{ patient: RawPatient }>("/api/v1/patients", { method: "POST", body });
  return toStaffPatient(patient);
}

/** Changes demographics only. `null` clears an optional field. */
export async function updatePatient(id: string, changes: PatientChanges): Promise<StaffPatient> {
  const { patient } = await authedRequest<{ patient: RawPatient }>(`/api/v1/patients/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: changes,
  });
  return toStaffPatient(patient);
}

export type PatientVisit = {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason: string | null;
  doctor: { id: string; fullName: string; specialization: string };
};

export function listPatientVisits(id: string, page: number, pageSize = 10): Promise<{ appointments: PatientVisit[]; pagination: Pagination }> {
  return authedRequest(`/api/v1/patients/${encodeURIComponent(id)}/appointments${query({ order: "desc", page, pageSize })}`);
}
