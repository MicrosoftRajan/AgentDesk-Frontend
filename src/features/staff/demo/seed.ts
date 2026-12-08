/* Starting sample data for the staff demo store (plan 36a). Development demo mode only.
- Every name ends in "(Sample)".
- There are no phone numbers.
- Dates are relative to the clinic's today, so the sample always looks current.
- Never sent to the server or stored on the device. */
import { addDays, clinicNow } from "../../patients/lib/clinic-time.ts";
import { toMinutes, toTime, weekdayOf } from "./slots.ts";
import type { Actor, ApprovalRequest, HistoryEntry, SampleDoctor, SamplePatient, SampleVisit, StaffDemoState, WeeklyBlock } from "./types.ts";

export const SAMPLE_RECEPTIONIST: Actor = { userId: "sample-receptionist", role: "receptionist" };
export const SAMPLE_ADMIN: Actor = { userId: "sample-admin", role: "admin" };

const DOCTORS: SampleDoctor[] = [
  { id: "sdoc-1", fullName: "Dr Kavya Rao (Sample)", specialization: "General Medicine", slotMinutes: 15 },
  { id: "sdoc-2", fullName: "Dr Arjun Mehta (Sample)", specialization: "Dermatology", slotMinutes: 20 },
  { id: "sdoc-3", fullName: "Dr Sana Qureshi (Sample)", specialization: "Paediatrics", slotMinutes: 30 },
];

const PATIENTS: SamplePatient[] = [
  { id: "spat-1", fullName: "Riya Sharma (Sample)", dateOfBirth: "1992-04-18" },
  { id: "spat-2", fullName: "Vikram Singh (Sample)", dateOfBirth: "1985-11-02" },
  { id: "spat-3", fullName: "Meera Iyer (Sample)", dateOfBirth: "2001-07-25" },
  { id: "spat-4", fullName: "Rahul Verma (Sample)", dateOfBirth: "1978-01-09" },
  { id: "spat-5", fullName: "Ananya Das (Sample)", dateOfBirth: "2015-09-30" },
];

/** Monday to Saturday, 09:00–13:00 and 15:00–18:00, for every sample doctor. Sunday is closed. */
const WEEKLY: WeeklyBlock[] = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
  { weekday, start: "09:00", end: "13:00" },
  { weekday, start: "15:00", end: "18:00" },
]);

/** The next `count` clinic days after today that are not Sunday. */
function workingDaysAfter(today: string, count: number): string[] {
  const days: string[] = [];
  for (let d = addDays(today, 1); days.length < count; d = addDays(d, 1)) if (weekdayOf(d) !== 0) days.push(d);
  return days;
}

const minutesAgo = (now: Date, m: number) => new Date(now.getTime() - m * 60_000).toISOString();

export function seedStaffDemo(now: Date): StaffDemoState {
  const [d1, d2, d3] = workingDaysAfter(clinicNow(now).date, 3) as [string, string, string];
  const slotOf = (doctorId: string) => DOCTORS.find((d) => d.id === doctorId)!.slotMinutes;
  const visit = (id: string, patientId: string, doctorId: string, date: string, startTime: string, status: SampleVisit["status"], reason: string | null): SampleVisit => ({
    id,
    patientId,
    doctorId,
    date,
    startTime,
    endTime: toTime(toMinutes(startTime) + slotOf(doctorId)),
    status,
    reason,
    rescheduledFrom: null,
  });

  const visits: SampleVisit[] = [
    visit("svis-1", "spat-1", "sdoc-1", d1, "09:00", "scheduled", "Fever and cough"),
    visit("svis-2", "spat-2", "sdoc-2", d1, "10:00", "scheduled", "Skin rash follow-up"),
    visit("svis-3", "spat-3", "sdoc-1", d2, "09:30", "scheduled", "Routine check-up"),
    visit("svis-4", "spat-4", "sdoc-3", d1, "15:00", "cancelled", "Vaccination"),
    visit("svis-5", "spat-5", "sdoc-2", d2, "16:00", "scheduled", "Allergy review"),
    visit("svis-6", "spat-1", "sdoc-3", d3, "10:00", "scheduled", "Child growth review"),
    visit("svis-7", "spat-2", "sdoc-1", d3, "11:00", "scheduled", "Blood pressure check"),
    visit("svis-8", "spat-3", "sdoc-2", d3, "12:00", "scheduled", null),
  ];

  const request = (
    id: string,
    kind: ApprovalRequest["kind"],
    visitId: string,
    createdMinutesAgo: number,
    reason: string,
    extra: Partial<ApprovalRequest> = {},
  ): ApprovalRequest => ({
    id,
    kind,
    visitId,
    requested: null,
    booking: null,
    reason,
    requestedBy: SAMPLE_RECEPTIONIST,
    createdAt: minutesAgo(now, createdMinutesAgo),
    expiresAt: minutesAgo(now, createdMinutesAgo - 30),
    status: "pending",
    decidedAt: null,
    decidedBy: null,
    note: null,
    resultVisitId: null,
    ...extra,
  });

  const requests: ApprovalRequest[] = [
    request("sreq-1", "cancel", "svis-1", 5, "Patient called to cancel"),
    request("sreq-2", "reschedule", "svis-2", 12, "Patient asked for a later day", { requested: { date: d2, startTime: "11:00" } }),
    // Close to expiring: two minutes left.
    request("sreq-3", "cancel", "svis-3", 28, "Patient is travelling"),
    request("sreq-4", "cancel", "svis-4", 180, "Duplicate booking", {
      status: "approved",
      decidedAt: minutesAgo(now, 170),
      decidedBy: SAMPLE_ADMIN,
    }),
    request("sreq-5", "reschedule", "svis-5", 240, "Clashes with work", {
      requested: { date: d3, startTime: "09:00" },
      status: "rejected",
      decidedAt: minutesAgo(now, 225),
      decidedBy: SAMPLE_ADMIN,
      note: "Doctor prefers to keep this slot",
    }),
    request("sreq-6", "cancel", "svis-6", 120, "Unwell, will call back", { status: "expired" }),
  ];

  const history: HistoryEntry[] = [
    ...requests.map((r, i) => ({ id: `shist-${i + 1}`, requestId: r.id, action: "submitted" as const, at: r.createdAt, actor: r.requestedBy })),
    { id: "shist-7", requestId: "sreq-4", action: "approved", at: minutesAgo(now, 170), actor: SAMPLE_ADMIN },
    { id: "shist-8", requestId: "sreq-5", action: "rejected", at: minutesAgo(now, 225), actor: SAMPLE_ADMIN },
    { id: "shist-9", requestId: "sreq-6", action: "expired", at: minutesAgo(now, 90), actor: null },
  ];

  return {
    doctors: DOCTORS,
    patients: PATIENTS,
    hours: Object.fromEntries(DOCTORS.map((d) => [d.id, WEEKLY])),
    visits,
    requests,
    history: history.sort((a, b) => a.at.localeCompare(b.at)),
    seq: 100,
  };
}
