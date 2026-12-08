import { authedRequest, query } from "@/shared/api/authed";

import type { Availability } from "../../appointments/api/appointments";
import type { AppointmentStatus, DoctorsPage, PatientsPage, StaffAppointmentView, StaffAppointmentsPage } from "./types";

/* Appointment, doctor and patient-search calls for the staff screens (plan 35b). Always the real
API: these never go through the patient demo fixtures. The server checks the role and validates
every body; booking re-checks the slot inside its transaction. */

export type AppointmentListQuery = {
  status?: AppointmentStatus;
  from?: string;
  to?: string;
  doctorId?: string;
  patientId?: string;
  order: "asc" | "desc";
  page: number;
  pageSize: number;
};

export function listAppointments(q: AppointmentListQuery): Promise<StaffAppointmentsPage> {
  return authedRequest<StaffAppointmentsPage>(`/api/v1/appointments${query(q)}`);
}

export async function getStaffAppointment(id: string): Promise<StaffAppointmentView> {
  return (await authedRequest<{ appointment: StaffAppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}`))
    .appointment;
}

export async function bookForPatient(body: {
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  reason?: string;
}): Promise<StaffAppointmentView> {
  const payload: Record<string, string> = {
    patientId: body.patientId,
    doctorId: body.doctorId,
    date: body.date,
    startTime: body.startTime,
  };
  if (body.reason?.trim()) payload.reason = body.reason.trim();
  return (await authedRequest<{ appointment: StaffAppointmentView }>("/api/v1/appointments", { method: "POST", body: payload }))
    .appointment;
}

/** Returns the NEW appointment; the old one becomes "rescheduled". */
export async function rescheduleStaff(id: string, body: { date: string; startTime: string }): Promise<StaffAppointmentView> {
  return (
    await authedRequest<{ appointment: StaffAppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}/reschedule`, {
      method: "POST",
      body,
    })
  ).appointment;
}

export async function cancelStaff(id: string): Promise<StaffAppointmentView> {
  return (
    await authedRequest<{ appointment: StaffAppointmentView }>(`/api/v1/appointments/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: {},
    })
  ).appointment;
}

export function getStaffAvailability(doctorId: string, date: string): Promise<Availability> {
  return authedRequest<Availability>(`/api/v1/doctors/${encodeURIComponent(doctorId)}/availability${query({ date })}`);
}

export function listStaffDoctors(): Promise<DoctorsPage> {
  return authedRequest<DoctorsPage>(`/api/v1/doctors${query({ pageSize: 100 })}`);
}

/** Patient search for pickers. The server needs at least 2 characters. */
export function searchPatients(q: string, pageSize = 8): Promise<PatientsPage> {
  return authedRequest<PatientsPage>(`/api/v1/patients${query({ q, pageSize })}`);
}

/** Only the name, for a filter chip. The rest of the record (including anything clinical) is dropped here. */
export async function getPatientName(id: string): Promise<{ id: string; fullName: string }> {
  const { patient } = await authedRequest<{ patient: { id: string; fullName: string } }>(`/api/v1/patients/${encodeURIComponent(id)}`);
  return { id: patient.id, fullName: patient.fullName };
}
