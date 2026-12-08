import { authedRequest, query } from "@/shared/api/authed";

import type { DoctorView, DoctorsPage, StaffAppointmentsPage } from "./types";

/* Doctors for the front desk (plan 35d). Always the real API. Everyone signed in may read doctors;
only admins may PATCH (the server enforces it). Non-admins get 404 for an inactive doctor's
profile, hours and free times. There is no API to add a doctor, change weekly hours, or list days off. */

export type DoctorSort = "name" | "fee" | "experience";

export function listDoctorsPage(q: { specialization?: string; sort: DoctorSort; page: number; pageSize?: number }): Promise<DoctorsPage> {
  return authedRequest<DoctorsPage>(
    `/api/v1/doctors${query({
      specialization: q.specialization,
      sort: q.sort,
      order: q.sort === "experience" ? "desc" : "asc",
      page: q.page,
      pageSize: q.pageSize ?? 50,
    })}`,
  );
}

export async function getStaffDoctor(id: string): Promise<DoctorView> {
  return (await authedRequest<{ doctor: DoctorView }>(`/api/v1/doctors/${encodeURIComponent(id)}`)).doctor;
}

export type ScheduleBlock = { startTime: string; endTime: string; slotDurationMinutes: number };
export type WeeklySchedule = { doctorId: string; timezone: string; days: { dayOfWeek: number; blocks: ScheduleBlock[] }[] };

export function getDoctorSchedule(id: string): Promise<WeeklySchedule> {
  return authedRequest<WeeklySchedule>(`/api/v1/doctors/${encodeURIComponent(id)}/schedule`);
}

/** Admin only. Sends only changed fields; the server validates every one. */
export async function updateDoctor(
  id: string,
  changes: Partial<Pick<DoctorView, "specialization" | "qualification" | "experienceYears" | "consultationFee" | "isActive">>,
): Promise<DoctorView> {
  return (
    await authedRequest<{ doctor: DoctorView }>(`/api/v1/doctors/${encodeURIComponent(id)}`, { method: "PATCH", body: changes })
  ).doctor;
}

/** The doctor's next scheduled visits from `from` (clinic date). */
export function listDoctorUpcoming(id: string, from: string, pageSize = 10): Promise<StaffAppointmentsPage> {
  return authedRequest<StaffAppointmentsPage>(
    `/api/v1/appointments${query({ doctorId: id, status: "scheduled", from, order: "asc", pageSize })}`,
  );
}
