/* Development demo mode only (plan 33): six labelled sample doctors and their weekly hours.
Fictional; no emails, phone numbers or logins. Uses the existing DoctorView shape unchanged.
No runtime imports, so Node's test runner can load it. */
import type { DoctorView } from "../api/types";

export const DEMO_CLINIC_TIME_ZONE = "Asia/Kolkata";

export type DemoScheduleBlock = { startTime: string; endTime: string; slotDurationMinutes: number };

/** Weekly hours: day 0 = Sunday … 6 = Saturday, clinic wall-clock time. */
export type DemoDoctorSchedule = { doctorId: string; days: number[]; blocks: DemoScheduleBlock[] };

export const DEMO_DOCTORS: readonly DoctorView[] = [
  { id: "demo-doc-1", fullName: "Dr. Ravi Sharma (Sample)", specialization: "General Medicine", qualification: "MBBS, MD", experienceYears: 8, consultationFee: 500, isActive: true, avatarUrl: null },
  { id: "demo-doc-2", fullName: "Dr. Asha Menon (Sample)", specialization: "Paediatrics", qualification: "MBBS, MD", experienceYears: 11, consultationFee: 600, isActive: true, avatarUrl: null },
  { id: "demo-doc-3", fullName: "Dr. Vikram Rao (Sample)", specialization: "Cardiology", qualification: "MBBS, DM", experienceYears: 15, consultationFee: 1200, isActive: true, avatarUrl: null },
  { id: "demo-doc-4", fullName: "Dr. Neha Kapoor (Sample)", specialization: "Dermatology", qualification: "MBBS, MD", experienceYears: 7, consultationFee: 700, isActive: true, avatarUrl: null },
  { id: "demo-doc-5", fullName: "Dr. Arjun Iyer (Sample)", specialization: "Orthopaedics", qualification: "MBBS, MS", experienceYears: 12, consultationFee: 900, isActive: true, avatarUrl: null },
  { id: "demo-doc-6", fullName: "Dr. Fatima Shaikh (Sample)", specialization: "ENT", qualification: "MBBS, MS", experienceYears: 9, consultationFee: 650, isActive: true, avatarUrl: null },
];

export const DEMO_SCHEDULES: readonly DemoDoctorSchedule[] = [
  { doctorId: "demo-doc-1", days: [1, 2, 3, 4, 5, 6], blocks: [{ startTime: "09:00", endTime: "13:00", slotDurationMinutes: 15 }, { startTime: "15:00", endTime: "18:00", slotDurationMinutes: 15 }] },
  { doctorId: "demo-doc-2", days: [1, 2, 3, 4, 5], blocks: [{ startTime: "10:00", endTime: "14:00", slotDurationMinutes: 15 }] },
  { doctorId: "demo-doc-3", days: [1, 3, 5], blocks: [{ startTime: "16:00", endTime: "20:00", slotDurationMinutes: 30 }] },
  { doctorId: "demo-doc-4", days: [2, 4, 6], blocks: [{ startTime: "09:30", endTime: "13:30", slotDurationMinutes: 20 }] },
  { doctorId: "demo-doc-5", days: [1, 2, 3, 4, 5, 6], blocks: [{ startTime: "17:00", endTime: "20:00", slotDurationMinutes: 20 }] },
  { doctorId: "demo-doc-6", days: [1, 2, 3, 4, 5], blocks: [{ startTime: "09:00", endTime: "12:00", slotDurationMinutes: 15 }] },
];

/** The one leave period: Dr. Fatima Shaikh, three consecutive days. */
export const DEMO_LEAVE_DOCTOR_ID = "demo-doc-6";

/** Starting visits per patient (§5 of the request). Dates are filled in at seed time from the clinic date. */
export type DemoSeedVisit = {
  id: string;
  doctorId: string;
  status: "scheduled" | "rescheduled" | "cancelled" | "completed";
  reason: string;
  startTime: string;
  /** Where the date comes from: the first matching working day searching forward from `fromOffset`
   * (future) or backward from `fromOffset` (past) days from the clinic date. */
  when: { direction: "forward" | "back"; fromOffset: number };
  rescheduledFrom?: string;
};

export const DEMO_SEED_VISITS: readonly DemoSeedVisit[] = [
  { id: "demo-apt-001", doctorId: "demo-doc-1", status: "scheduled", reason: "General health consultation.", startTime: "10:00", when: { direction: "forward", fromOffset: 1 } },
  { id: "demo-apt-002", doctorId: "demo-doc-2", status: "scheduled", reason: "Routine child health consultation.", startTime: "11:00", when: { direction: "forward", fromOffset: 2 } },
  // Moved before it happened; its original date has now passed, so it shows under Past as "Moved".
  { id: "demo-apt-003", doctorId: "demo-doc-3", status: "rescheduled", reason: "Cardiology follow-up.", startTime: "16:00", when: { direction: "back", fromOffset: -3 } },
  { id: "demo-apt-004", doctorId: "demo-doc-3", status: "scheduled", reason: "Cardiology follow-up.", startTime: "17:00", when: { direction: "forward", fromOffset: 1 }, rescheduledFrom: "demo-apt-003" },
  { id: "demo-apt-005", doctorId: "demo-doc-4", status: "cancelled", reason: "Skin consultation.", startTime: "10:10", when: { direction: "back", fromOffset: -5 } },
  { id: "demo-apt-006", doctorId: "demo-doc-1", status: "completed", reason: "General health check-up.", startTime: "09:15", when: { direction: "back", fromOffset: -14 } },
  { id: "demo-apt-007", doctorId: "demo-doc-5", status: "completed", reason: "Joint pain consultation.", startTime: "17:20", when: { direction: "back", fromOffset: -28 } },
];
