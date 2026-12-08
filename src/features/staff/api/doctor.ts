import { authedRequest, query } from "@/shared/api/authed";
import { ApiError } from "@/shared/api/client";

import type { DoctorView } from "../../patients/api/types";
import { buildDirectory, careSince, toDoctorPatient, type DirectoryEntry, type DoctorPatient } from "../lib/doctor-patients";
import { getStaffAvailability } from "./appointments";
import { getDoctorSchedule, type WeeklySchedule } from "./doctors";
import type { PatientVisit } from "./patients";
import type { Pagination, StaffAppointmentsPage } from "./types";

/* Fetchers for the Doctor workspace (plan 38). Real API only: no fixtures are imported here.
The server scopes every appointment list to the signed-in doctor, so these never name a doctor. */

export type OwnDoctor = { doctor: DoctorView | null };

/**
 * The signed-in doctor's own profile from `GET /doctors/me`. The server finds it from the token;
 * nothing is sent. A doctor login with no linked doctor record (404 DOCTOR_PROFILE_NOT_FOUND)
 * gives `doctor: null`, and the screen says the details aren't available. Other errors propagate.
 */
export async function getOwnDoctor(): Promise<OwnDoctor> {
  try {
    return { doctor: (await authedRequest<{ doctor: DoctorView }>("/api/v1/doctors/me")).doctor };
  } catch (error) {
    if (error instanceof ApiError && error.code === "DOCTOR_PROFILE_NOT_FOUND") return { doctor: null };
    throw error;
  }
}

/* ---- Patients (plan 38d) ---- */

const PAGE = 100; // the server's MAX_PAGE_SIZE
const MAX_DIRECTORY_PAGES = 10;

export type PatientDirectory = { entries: DirectoryEntry[]; since: string; complete: boolean };

/**
 * The doctor's patients, built from their own appointments (server-scoped) from the care window's
 * start onward, so it matches who the server lets the doctor open. Newest first, up to 1,000
 * visits, so if the cap is hit the oldest visits are the ones left out; `complete` is then false
 * and the screen says the list may be partial.
 * There is no doctor patient-list endpoint, and `GET /patients` is front desk only.
 */
export async function getPatientDirectory(today: string, now: Date): Promise<PatientDirectory> {
  const since = careSince(today);
  const path = (page: number) => `/api/v1/appointments${query({ from: since, order: "desc", pageSize: PAGE, page })}`;
  const first = await authedRequest<StaffAppointmentsPage>(path(1));
  const rows = [...first.appointments];
  const pages = Math.min(first.pagination.totalPages, MAX_DIRECTORY_PAGES);
  if (pages > 1) {
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => authedRequest<StaffAppointmentsPage>(path(i + 2))));
    for (const page of rest) rows.push(...page.appointments);
  }
  return { entries: buildDirectory(rows, since, now), since, complete: rows.length >= first.pagination.total };
}

/** One patient, reduced by an allow-list: medical notes (sent to doctors) never leave this function. */
export async function getDoctorPatient(id: string): Promise<DoctorPatient> {
  const { patient } = await authedRequest<{ patient: Record<string, unknown> }>(`/api/v1/patients/${encodeURIComponent(id)}`);
  return toDoctorPatient(patient);
}

export type VisitsPage = { appointments: PatientVisit[]; pagination: Pagination };

/** The doctor's own visits with this patient (the server adds the doctor scope). */
export function listDoctorPatientVisits(
  id: string,
  q: { status?: "scheduled"; from?: string; to?: string; order: "asc" | "desc"; page: number; pageSize: number },
): Promise<VisitsPage> {
  return authedRequest<VisitsPage>(`/api/v1/patients/${encodeURIComponent(id)}/appointments${query(q)}`);
}

/* ---- Schedule (plan 38e) ---- */

/**
 * The doctor's own weekly hours: `/doctors/me` for the id, then `GET /doctors/:id/schedule`.
 * Read-only: there is no API to change hours or days off. The schedule route hides inactive
 * doctors from non-admins (the doctor included), so an inactive profile returns `inactive: true`
 * without asking. No linked profile → `doctor: null`.
 */
export type OwnSchedule = { doctor: DoctorView | null; schedule: WeeklySchedule | null; inactive: boolean };

export async function getOwnSchedule(): Promise<OwnSchedule> {
  const { doctor } = await getOwnDoctor();
  if (!doctor) return { doctor: null, schedule: null, inactive: false };
  if (!doctor.isActive) return { doctor, schedule: null, inactive: true };
  return { doctor, schedule: await getDoctorSchedule(doctor.id), inactive: false };
}

/** Free times for the doctor on one clinic date (server: weekly hours, days off, bookings, 15-minute cut-off). */
export const getOwnFreeTimes = getStaffAvailability;

