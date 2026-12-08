import { demoClinic } from "@/features/patients/fixtures";
import { authedRequest, query } from "@/shared/api/authed";

import type {
  AppointmentStatus,
  AppointmentView,
  AppointmentsPage,
  DoctorView,
  DoctorsPage,
} from "@/features/patients/api/types";

/* Appointments and doctors API for patients (plan 29). Free times always come from the server;
the app never computes slots. Patient changes go straight here (no Cohere, no approval card). */

export type { AppointmentStatus, AppointmentView, DoctorView };

export type Slot = { startTime: string; endTime: string };
export type Availability = { doctorId: string; date: string; timezone: string; slots: Slot[] };
/** Plan 54: free-slot counts per date for one month, inside the booking window only. */
export type MonthAvailability = { doctorId: string; month: string; timezone: string; days: { date: string; freeSlots: number }[] };

export function listDoctors(params: { page?: number; pageSize?: number; specialization?: string } = {}): Promise<DoctorsPage> {
  const demo = demoClinic();
  if (demo) return demo.listDoctors(params);
  return authedRequest<DoctorsPage>(
    `/api/v1/doctors${query({ page: params.page, pageSize: params.pageSize ?? 50, specialization: params.specialization })}`,
  );
}

export async function getDoctor(id: string): Promise<DoctorView> {
  const demo = demoClinic();
  if (demo) return demo.getDoctor(id);
  return (await authedRequest<{ doctor: DoctorView }>(`/api/v1/doctors/${encodeURIComponent(id)}`)).doctor;
}

export function getAvailability(doctorId: string, date: string): Promise<Availability> {
  const demo = demoClinic();
  if (demo) return demo.getAvailability(doctorId, date);
  return authedRequest<Availability>(`/api/v1/doctors/${encodeURIComponent(doctorId)}/availability${query({ date })}`);
}

/** `month` is YYYY-MM. Dates outside the booking window are left out by the server. */
export function getMonthAvailability(doctorId: string, month: string): Promise<MonthAvailability> {
  const demo = demoClinic();
  if (demo) return demo.getMonthAvailability(doctorId, month);
  return authedRequest<MonthAvailability>(`/api/v1/doctors/${encodeURIComponent(doctorId)}/availability/month${query({ month })}`);
}

export async function bookAppointment(body: {
  doctorId: string;
  date: string;
  startTime: string;
  reason?: string;
}): Promise<AppointmentView> {
  const demo = demoClinic();
  if (demo) return demo.bookAppointment(body);
  const payload: Record<string, string> = { doctorId: body.doctorId, date: body.date, startTime: body.startTime };
  if (body.reason?.trim()) payload.reason = body.reason.trim();
  return (await authedRequest<{ appointment: AppointmentView }>("/api/v1/appointments", { method: "POST", body: payload }))
    .appointment;
}

export function listMyAppointments(params: {
  status?: AppointmentStatus;
  from?: string;
  to?: string;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
}): Promise<AppointmentsPage> {
  const demo = demoClinic();
  if (demo) return demo.listMyAppointments(params);
  return authedRequest<AppointmentsPage>(`/api/v1/appointments/mine${query(params)}`);
}

export async function getAppointment(id: string): Promise<AppointmentView> {
  const demo = demoClinic();
  if (demo) return demo.getAppointment(id);
  return (await authedRequest<{ appointment: AppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}`))
    .appointment;
}

/** Returns the NEW appointment; the old one becomes "rescheduled". */
export async function rescheduleAppointment(id: string, body: { date: string; startTime: string }): Promise<AppointmentView> {
  const demo = demoClinic();
  if (demo) return demo.rescheduleAppointment(id, body);
  return (
    await authedRequest<{ appointment: AppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}/reschedule`, {
      method: "POST",
      body,
    })
  ).appointment;
}
