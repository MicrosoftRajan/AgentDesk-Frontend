/* API response models for the patient dashboard. They mirror the backend types in
backend/src/modules/{appointments,doctors}/*.types.ts and contain nothing the server does not send. */

/** Backend enum. `in_consultation` (plan 39a): the doctor has started the visit. */
export type AppointmentStatus = "scheduled" | "in_consultation" | "completed" | "cancelled" | "no_show" | "rescheduled";

export type AppointmentView = {
  id: string;
  /** Clinic date, YYYY-MM-DD (Asia/Kolkata). */
  date: string;
  /** HH:MM or HH:MM:SS, clinic time. */
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason: string | null;
  rescheduledFrom: string | null;
  doctor: { id: string; fullName: string; specialization: string };
  /** Plan 55c: an open visit change request (backend PendingChange). Staff see it for any open request;
  a patient only while the clinic's proposal waits for their answer. Write responses leave it out. */
  pendingChange?: PendingChange | null;
};

/** Backend `change_request_status`. */
export type ChangeRequestStatus =
  | "pending"
  | "under_review"
  | "awaiting_patient_confirmation"
  | "approved"
  | "rejected"
  | "withdrawn";

/** Backend appointments.types.ts PendingChange. Never contains the doctor's reason. */
export type PendingChange = {
  requestId: string;
  /** Only an open status: pending, under_review or awaiting_patient_confirmation. */
  status: ChangeRequestStatus;
  /** Set only while a proposal is held. */
  proposed: { doctorName: string; specialization: string; date: string; startTime: string; endTime: string } | null;
  changesDoctor: boolean;
  changesTime: boolean;
};

export type DoctorView = {
  id: string;
  fullName: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  consultationFee: number;
  isActive: boolean;
  /** The doctor's photo (profiles.avatar_url), or null: the app then shows initials (plan 54). */
  avatarUrl: string | null;
};

export type Pagination = { page: number; pageSize: number; total: number; totalPages: number };

export type AppointmentsPage = { appointments: AppointmentView[]; pagination: Pagination };
export type DoctorsPage = { doctors: DoctorView[]; pagination: Pagination };
