import { authedRequest, query } from "@/shared/api/authed";

import type {
  ClinicDoctors,
  DayAppointments,
  DoctorsPage,
  LaterScheduled,
  PatientsPage,
  RecentPatients,
  StaffAppointmentsPage,
} from "./types";

/* Fetchers for the Admin and Receptionist dashboards (plan 34). Only existing, confirmed
endpoints. Counts come from the server's `pagination.total`, never from adding up a page.
No fixtures: staff dashboards are API-only. Components never call these; hooks do. */

const PAGE = 100; // the server's MAX_PAGE_SIZE
const MAX_DAY_PAGES = 10;

/** Every appointment on one clinic day, soonest first. Pages through up to 1,000 rows. */
export async function getDayAppointments(date: string): Promise<DayAppointments> {
  const path = (page: number) =>
    `/api/v1/appointments${query({ from: date, to: date, order: "asc", pageSize: PAGE, page })}`;
  const first = await authedRequest<StaffAppointmentsPage>(path(1));
  const rows = [...first.appointments];
  const pages = Math.min(first.pagination.totalPages, MAX_DAY_PAGES);
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) => authedRequest<StaffAppointmentsPage>(path(i + 2))),
    );
    for (const page of rest) rows.push(...page.appointments);
  }
  const total = first.pagination.total;
  return { date, rows, total, complete: rows.length >= total };
}

/** Scheduled visits from `from` on: the server's count and the soonest `limit`. */
export async function getScheduledFrom(from: string, limit = 5): Promise<LaterScheduled> {
  const page = await authedRequest<StaffAppointmentsPage>(
    `/api/v1/appointments${query({ status: "scheduled", from, order: "asc", pageSize: limit })}`,
  );
  return { total: page.pagination.total, soonest: page.appointments };
}

/** The newest patient records and the total number of patients. */
export async function getRecentPatients(limit = 5): Promise<RecentPatients> {
  const page = await authedRequest<PatientsPage>(
    `/api/v1/patients${query({ sort: "createdAt", order: "desc", pageSize: limit })}`,
  );
  return { total: page.pagination.total, patients: page.patients };
}

/** The clinic's doctors (first 100 by name) and the total number of doctors. */
export async function getClinicDoctors(): Promise<ClinicDoctors> {
  const page = await authedRequest<DoctorsPage>(`/api/v1/doctors${query({ pageSize: PAGE })}`);
  return { total: page.pagination.total, doctors: page.doctors };
}
