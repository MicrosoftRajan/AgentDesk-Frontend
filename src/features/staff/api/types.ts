/* API response models for the staff dashboards. They mirror the backend types in
backend/src/modules/{appointments,patients,doctors}/*.types.ts and hold nothing the server
does not send. Staff views never include medical notes. */
import type { AppointmentView, DoctorView, Pagination } from "../../patients/api/types";

export type { AppointmentStatus, DoctorView, Pagination } from "../../patients/api/types";

/** The appointments list as staff see it: the server adds the patient's id and name. */
export type StaffAppointmentView = AppointmentView & { patient?: { id: string; fullName: string } };

/** GET /api/v1/patients (search) rows: just enough to pick the right person at the desk. */
export type PatientSummary = { id: string; fullName: string; phone: string; dateOfBirth: string };

export type StaffAppointmentsPage = { appointments: StaffAppointmentView[]; pagination: Pagination };
export type PatientsPage = { patients: PatientSummary[]; pagination: Pagination };
export type DoctorsPage = { doctors: DoctorView[]; pagination: Pagination };

/** Every appointment on one clinic day. `complete` is false when the day had more rows than we page through. */
export type DayAppointments = { date: string; rows: StaffAppointmentView[]; total: number; complete: boolean };

/** Scheduled visits after today: the server's count plus the soonest few. */
export type LaterScheduled = { total: number; soonest: StaffAppointmentView[] };

export type RecentPatients = { total: number; patients: PatientSummary[] };

export type ClinicDoctors = { total: number; doctors: DoctorView[] };
