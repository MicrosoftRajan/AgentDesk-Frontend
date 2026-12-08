import { demoClinic } from "@/features/patients/fixtures";
import { authedRequest, query } from "@/shared/api/authed";

import type { AppointmentView, AppointmentsPage, DoctorView, DoctorsPage } from "./types";

/* Fetchers for the patient dashboard. Presentation components never call these; hooks do. */

/** The patient's scheduled visits from `today` (clinic date) on, soonest first. */
export async function getScheduledFrom(today: string, limit = 5): Promise<AppointmentView[]> {
  const demo = demoClinic();
  if (demo) return demo.getScheduledFrom(today, limit);
  const page = await authedRequest<AppointmentsPage>(
    `/api/v1/appointments/mine${query({ status: "scheduled", from: today, order: "asc", pageSize: limit })}`,
  );
  return page.appointments;
}

/** The patient's latest appointments by visit date, newest first. */
export async function getRecentAppointments(limit = 5): Promise<AppointmentView[]> {
  const demo = demoClinic();
  if (demo) return demo.getRecentAppointments(limit);
  const page = await authedRequest<AppointmentsPage>(
    `/api/v1/appointments/mine${query({ order: "desc", pageSize: limit })}`,
  );
  return page.appointments;
}

export async function getClinicDoctors(limit = 6): Promise<DoctorView[]> {
  const demo = demoClinic();
  if (demo) return demo.getClinicDoctors(limit);
  const page = await authedRequest<DoctorsPage>(`/api/v1/doctors${query({ pageSize: limit })}`);
  return page.doctors.filter((d) => d.isActive);
}

export async function cancelAppointment(id: string): Promise<AppointmentView> {
  const demo = demoClinic();
  if (demo) return demo.cancelAppointment(id);
  const result = await authedRequest<{ appointment: AppointmentView }>(
    `/api/v1/appointments/${encodeURIComponent(id)}/cancel`,
    { method: "POST", body: {} },
  );
  return result.appointment;
}
