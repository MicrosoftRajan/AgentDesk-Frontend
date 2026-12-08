/* Shapes for the staff sample store (plan 36a). Development demo mode only: every record here is
labelled sample data, lives in memory, and is never sent to the server or stored on the device. */
import type { AppointmentStatus } from "../api/types";

export type StaffRole = "admin" | "receptionist";

/** Who is acting. `userId` is the signed-in staff user's id, used only in memory. */
export type Actor = { userId: string; role: StaffRole };

export type SampleDoctor = { id: string; fullName: string; specialization: string; slotMinutes: number };

/** No phone numbers or medical notes: the sample needs only enough to recognise the person. */
export type SamplePatient = { id: string; fullName: string; dateOfBirth: string };

/** A block of weekly hours. `weekday`: 0 = Sunday … 6 = Saturday. Times are "HH:MM", clinic time. */
export type WeeklyBlock = { weekday: number; start: string; end: string };

export type Slot = { startTime: string; endTime: string };

/** Plan 38f: the backend's notification_type values. No other kinds are invented. */
/** Plan 39-fix: no "action_pending": doctors have no approval queue. */
export type SampleNotificationType = "booked" | "rescheduled" | "cancelled" | "reminder";

/** Plan 38f: a sample notification (Doctor store only). `link` opens a sample visit (39-fix: visits only). */
export type SampleNotification = {
  id: string;
  type: SampleNotificationType;
  title: string;
  body: string;
  at: string;
  read: boolean;
  link: { kind: "visit"; id: string } | null;
};

/** Plan 38e: a sample leave or unavailable period, both dates inclusive (clinic dates), with a reason. */
export type SampleDayOff = { id: string; startDate: string; endDate: string; reason: string };

export type SampleVisit = {
  id: string;
  patientId: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: AppointmentStatus;
  reason: string | null;
  /** The visit this one replaced, after an approved reschedule. */
  rescheduledFrom: string | null;
};

/** Plan 36d adds "book": a new sample visit, created only when an admin approves. */
export type RequestKind = "cancel" | "reschedule" | "book";
export type RequestStatus = "pending" | "approved" | "rejected" | "expired";

export type ApprovalRequest = {
  id: string;
  kind: RequestKind;
  /** The visit to cancel or move. null for a booking (there is no visit until it is approved). */
  visitId: string | null;
  /** Reschedule and booking: the day and time asked for. */
  requested: { date: string; startTime: string } | null;
  /** Booking only: who and with whom. */
  booking: { patientId: string; doctorId: string } | null;
  reason: string | null;
  requestedBy: Actor;
  /** ISO instants. */
  createdAt: string;
  expiresAt: string;
  status: RequestStatus;
  decidedAt: string | null;
  decidedBy: Actor | null;
  note: string | null;
  /** After an approved reschedule or booking: the new visit. */
  resultVisitId: string | null;
};

export type HistoryAction = "submitted" | "approved" | "rejected" | "expired";

export type HistoryEntry = {
  id: string;
  requestId: string;
  action: HistoryAction;
  at: string;
  /** null when the system expired the request. */
  actor: Actor | null;
};

/** Plan 48c: a sample saved prescription (Doctor sample store only). In memory; never sent or stored. */
export type SampleMedicine = { medicine: string; dose: string; frequency: string; duration: string; instructions: string | null };
export type SamplePrescription = { savedAt: string; medicines: readonly SampleMedicine[] };

export type StaffDemoState = {
  readonly doctors: readonly SampleDoctor[];
  readonly patients: readonly SamplePatient[];
  readonly hours: Readonly<Record<string, readonly WeeklyBlock[]>>;
  readonly visits: readonly SampleVisit[];
  readonly requests: readonly ApprovalRequest[];
  /** Plan 38e (Doctor sample store only): days off per doctor. Absent in the front-desk store. */
  readonly daysOff?: Readonly<Record<string, readonly SampleDayOff[]>>;
  /** Plan 38f (Doctor sample store only): the doctor's sample notifications, newest first. */
  readonly notifications?: readonly SampleNotification[];
  /** Plan 48c (Doctor sample store only): saved sample prescriptions by sample visit id. */
  readonly prescriptions?: Readonly<Record<string, SamplePrescription>>;
  readonly history: readonly HistoryEntry[];
  /** Next number for generated ids. */
  readonly seq: number;
};

export type RequestInput =
  | { kind: "cancel"; visitId: string; reason?: string }
  | { kind: "reschedule"; visitId: string; date: string; startTime: string; reason?: string }
  | { kind: "book"; patientId: string; doctorId: string; date: string; startTime: string; reason?: string };
