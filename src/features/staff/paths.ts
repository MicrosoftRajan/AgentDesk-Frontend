import type { Href } from "expo-router";

import type { FrontDeskRole } from "./nav";

/* Links inside a front-desk workspace (plan 35b). The role comes from the guarded layout, so an
admin's links stay under /staff/admin and a receptionist's under /staff/receptionist. */

export const staffPaths = {
  dashboard: (role: FrontDeskRole) => `/staff/${role}` as Href,
  appointments: (role: FrontDeskRole) => `/staff/${role}/appointments` as Href,
  appointment: (role: FrontDeskRole, id: string) => `/staff/${role}/appointments/${encodeURIComponent(id)}` as Href,
  reschedule: (role: FrontDeskRole, id: string) =>
    `/staff/${role}/appointments/${encodeURIComponent(id)}?action=reschedule` as Href,
  book: (role: FrontDeskRole) => `/staff/${role}/appointments/new` as Href,
  bookFor: (role: FrontDeskRole, patientId: string) =>
    `/staff/${role}/appointments/new?patient=${encodeURIComponent(patientId)}` as Href,
  patients: (role: FrontDeskRole) => `/staff/${role}/patients` as Href,
  patient: (role: FrontDeskRole, id: string) => `/staff/${role}/patients/${encodeURIComponent(id)}` as Href,
  editPatient: (role: FrontDeskRole, id: string) => `/staff/${role}/patients/${encodeURIComponent(id)}?action=edit` as Href,
  registerPatient: (role: FrontDeskRole) => `/staff/${role}/patients/new` as Href,
  doctors: (role: FrontDeskRole) => `/staff/${role}/doctors` as Href,
  doctor: (role: FrontDeskRole, id: string) => `/staff/${role}/doctors/${encodeURIComponent(id)}` as Href,
  editDoctor: (role: FrontDeskRole, id: string) => `/staff/${role}/doctors/${encodeURIComponent(id)}?action=edit` as Href,
  /** Booking with the doctor (and optionally the day) already chosen. */
  bookWithDoctor: (role: FrontDeskRole, doctorId: string, date?: string) =>
    `/staff/${role}/appointments/new?doctor=${encodeURIComponent(doctorId)}${date ? `&date=${date}` : ""}` as Href,
  doctorAppointments: (role: FrontDeskRole, doctorId: string) =>
    `/staff/${role}/appointments?range=upcoming&doctor=${encodeURIComponent(doctorId)}` as Href,
  /** Appointments filtered to one patient (IDs only in the URL, never names). */
  patientAppointments: (role: FrontDeskRole, patientId: string) =>
    `/staff/${role}/appointments?range=upcoming&patient=${encodeURIComponent(patientId)}` as Href,
  /** Plan 36b, admin only (sample data). The URL carries only the filter and the request id. */
  approvals: (filter?: string) => (filter && filter !== "pending" ? `/staff/admin/approvals?status=${encodeURIComponent(filter)}` : "/staff/admin/approvals") as Href,
  approval: (id: string) => `/staff/admin/approvals/${encodeURIComponent(id)}` as Href,
  /** Plan 36c, receptionist only (sample data). Only the filter, kind and ids go in the URL. */
  requests: (filter?: string) =>
    (filter && filter !== "pending" ? `/staff/receptionist/requests?status=${encodeURIComponent(filter)}` : "/staff/receptionist/requests") as Href,
  request: (id: string) => `/staff/receptionist/requests/${encodeURIComponent(id)}` as Href,
  /** Plan 40, admin only: staff accounts. Only the id goes in the URL. */
  team: "/staff/admin/staff" as Href,
  addTeamMember: "/staff/admin/staff/new" as Href,
  teamMember: (id: string) => `/staff/admin/staff/${encodeURIComponent(id)}` as Href,
  /** Plan 55c, admin only: visit change requests (real API). Only the filter and the id go in the URL. */
  visitChanges: (status?: string) =>
    (status ? `/staff/admin/visit-changes?status=${encodeURIComponent(status)}` : "/staff/admin/visit-changes") as Href,
  visitChange: (id: string) => `/staff/admin/visit-changes/${encodeURIComponent(id)}` as Href,
  newRequest: (visitId?: string, kind?: "cancel" | "reschedule") => {
    const q = [visitId ? `visit=${encodeURIComponent(visitId)}` : "", kind ? `kind=${kind}` : ""].filter(Boolean).join("&");
    return `/staff/receptionist/requests/new${q ? `?${q}` : ""}` as Href;
  },
};

/* Doctor workspace links (plan 38). Only ids and filters go in the URL, never names. */
export const doctorPaths = {
  overview: "/staff/doctor" as Href,
  appointments: (qs?: string) => `/staff/doctor/appointments${qs ? `?${qs}` : ""}` as Href,
  appointment: (id: string) => `/staff/doctor/appointments/${encodeURIComponent(id)}` as Href,
  /** The doctor's visits with one patient (used by the 38d patient pages). */
  patientAppointments: (patientId: string) => `/staff/doctor/appointments?range=upcoming&patient=${encodeURIComponent(patientId)}` as Href,
  /** Demo mode only: a sample visit, and its reschedule step. */
  sampleVisit: (id: string) => `/staff/doctor/appointments/sample/${encodeURIComponent(id)}` as Href,
  sampleReschedule: (id: string) => `/staff/doctor/appointments/sample/${encodeURIComponent(id)}?action=reschedule` as Href,
  /** Plan 38d. The search text never goes in the URL. */
  patients: "/staff/doctor/patients" as Href,
  patient: (id: string) => `/staff/doctor/patients/${encodeURIComponent(id)}` as Href,
  /* Plan 39e: the same profile with the Ask AI summary opened (from the Patients list). */
  patientAskAi: (id: string) => `/staff/doctor/patients/${encodeURIComponent(id)}?ask=1` as Href,
  samplePatient: (id: string) => `/staff/doctor/patients/sample/${encodeURIComponent(id)}` as Href,
  /* 39e follow-up: the sample patient with the sample summary opened (demo mode only). */
  samplePatientAskAi: (id: string) => `/staff/doctor/patients/sample/${encodeURIComponent(id)}?ask=1` as Href,
  /** Plan 38e. */
  schedule: "/staff/doctor/schedule" as Href,
  /** Plan 38f, demo mode only: sample notifications. */
  notifications: "/staff/doctor/notifications" as Href,
  /** Plan 55c: the doctor's own "can't attend" requests (real API). */
  requests: (status?: string) => (status ? `/staff/doctor/requests?status=${encodeURIComponent(status)}` : "/staff/doctor/requests") as Href,
  request: (id: string) => `/staff/doctor/requests/${encodeURIComponent(id)}` as Href,
  /** Plan 38f: the doctor's account and settings. */
  profile: "/staff/doctor/profile" as Href,
};
