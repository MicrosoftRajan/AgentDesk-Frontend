/* Starting sample data for the Doctor workspace (plan 38c). Development demo mode only.
- Its own store, separate from the front-desk sample store (plan 36), so Admin and Receptionist
  sample data and the assistant's name matching don't change.
- One sample doctor and their patients. Every name ends in "(Sample)". No phone numbers.
- Dates are relative to the clinic's today. A visit today is "completed" only once it has ended
  (clinic time), so the sample never claims a future visit is done.
- Never sent to the server or stored on the device. */
import { addDays, clinicNow } from "../../patients/lib/clinic-time.ts";
import { SAMPLE_SELF_DOCTOR_ID } from "./ids.ts";
import { clinicMinute, toMinutes, toTime, weekdayOf } from "./slots.ts";
import type {
  SampleDoctor,
  SampleNotification,
  SamplePatient,
  SampleVisit,
  StaffDemoState,
  WeeklyBlock,
} from "./types.ts";

const DOCTOR: SampleDoctor = {
  id: SAMPLE_SELF_DOCTOR_ID,
  fullName: "Dr Arjun Sharma (Sample)",
  specialization: "General Physician",
  slotMinutes: 15,
};

const P = {
  aarav: "5a000000-0000-4000-8000-000000000001",
  priya: "5a000000-0000-4000-8000-000000000002",
  rahul: "5a000000-0000-4000-8000-000000000003",
  ananya: "5a000000-0000-4000-8000-000000000004",
  rohan: "5a000000-0000-4000-8000-000000000005",
  sneha: "5a000000-0000-4000-8000-000000000006",
} as const;

const PATIENTS: SamplePatient[] = [
  { id: P.aarav, fullName: "Aarav Mehta (Sample)", dateOfBirth: "1990-03-14" },
  { id: P.priya, fullName: "Priya Singh (Sample)", dateOfBirth: "1987-08-21" },
  { id: P.rahul, fullName: "Rahul Verma (Sample)", dateOfBirth: "1978-01-09" },
  { id: P.ananya, fullName: "Ananya Gupta (Sample)", dateOfBirth: "1999-12-05" },
  { id: P.rohan, fullName: "Rohan Kapoor (Sample)", dateOfBirth: "1982-06-30" },
  { id: P.sneha, fullName: "Sneha Sharma (Sample)", dateOfBirth: "1995-02-11" },
];

/** Monday to Saturday, 09:00–13:00 and 15:00–18:00. Sunday is closed. */
const WEEKLY: WeeklyBlock[] = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
  { weekday, start: "09:00", end: "13:00" },
  { weekday, start: "15:00", end: "18:00" },
]);

function workingDaysAfter(today: string, count: number): string[] {
  const days: string[] = [];
  for (let d = addDays(today, 1); days.length < count; d = addDays(d, 1)) if (weekdayOf(d) !== 0) days.push(d);
  return days;
}

function workingDayBefore(today: string): string {
  let d = addDays(today, -1);
  while (weekdayOf(d) === 0) d = addDays(d, -1);
  return d;
}

export function seedDoctorDemo(now: Date): StaffDemoState {
  const today = clinicNow(now).date;
  const { minutes } = clinicMinute(now);
  const [d1, d2, d3] = workingDaysAfter(today, 3) as [string, string, string];
  const before = workingDayBefore(today);
  const id = (n: number) => `5b000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const v = (n: number, patientId: string, date: string, startTime: string, status: SampleVisit["status"], reason: string | null): SampleVisit => ({
    id: id(n),
    patientId,
    doctorId: DOCTOR.id,
    date,
    startTime,
    endTime: toTime(toMinutes(startTime) + DOCTOR.slotMinutes),
    status,
    reason,
    rescheduledFrom: null,
  });
  // Completed only once the visit has ended; one in progress stays "scheduled" (and can't be changed: it has started).
  const todayStatus = (startTime: string): SampleVisit["status"] =>
    toMinutes(startTime) + DOCTOR.slotMinutes <= minutes ? "completed" : "scheduled";

  const visits: SampleVisit[] = [
    v(1, P.aarav, before, "10:00", "completed", "Fever for three days"),
    v(2, P.rohan, before, "11:00", "no_show", "Follow-up"),
    v(3, P.priya, before, "15:00", "completed", "Annual check-up"),
    v(4, P.sneha, today, "09:30", todayStatus("09:30"), "Headache"),
    v(5, P.aarav, today, "10:30", todayStatus("10:30"), "Fever follow-up"),
    v(6, P.rahul, today, "11:15", "cancelled", "Back pain"),
    v(7, P.ananya, today, "12:00", todayStatus("12:00"), "Cough and cold"),
    v(8, P.priya, today, "15:30", todayStatus("15:30"), "Report review"),
    v(9, P.rohan, today, "17:00", todayStatus("17:00"), "Blood pressure check"),
    v(10, P.ananya, d1, "09:00", "scheduled", "Follow-up"),
    v(11, P.sneha, d1, "10:15", "scheduled", "Migraine review"),
    v(12, P.rohan, d1, "15:00", "cancelled", "Diet consultation"),
    v(13, P.priya, d2, "11:00", "scheduled", null),
    v(14, P.aarav, d3, "16:00", "scheduled", "General check-up"),
    // Plan 38f: a follow-up booking, and a visit moved to a later day.
    v(15, P.sneha, d2, "15:30", "scheduled", "Follow-up"),
    { ...v(16, P.ananya, d2, "09:15", "rescheduled", "Thyroid review") }, // moved …
    { ...v(17, P.ananya, d3, "09:30", "scheduled", "Thyroid review"), rescheduledFrom: id(16) }, // … to here
  ];

  return {
    doctors: [DOCTOR],
    patients: PATIENTS,
    hours: { [DOCTOR.id]: WEEKLY },
    visits,
    // Plan 39-fix: doctors have no approval queue; only the admin decides AI requests (front-desk store).
    requests: [],
    history: [],
    notifications: sampleNotifications(now, id),
    // Plan 38e: one sample leave, ten and eleven days from today (no sample visits fall on it).
    daysOff: { [DOCTOR.id]: [{ id: "off-1", startDate: addDays(today, 10), endDate: addDays(today, 11), reason: "Medical conference" }] },
    seq: 100,
  };
}

/** Sample notifications about the sample doctor's own visits (plan 38f; 39-fix: visit links only, no AI requests). */
function sampleNotifications(now: Date, id: (n: number) => string): SampleNotification[] {
  const ago = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();
  return [
    { id: "dnote-1", type: "booked", title: "Appointment booked", body: "Sneha Sharma (Sample) booked a follow-up visit.", at: ago(290), read: false, link: { kind: "visit", id: id(15) } },
    { id: "dnote-2", type: "rescheduled", title: "Appointment rescheduled", body: "Ananya Gupta (Sample) was moved to a new time.", at: ago(350), read: true, link: { kind: "visit", id: id(17) } },
    { id: "dnote-3", type: "cancelled", title: "Appointment cancelled", body: "Rohan Kapoor (Sample)'s visit was cancelled.", at: ago(150), read: true, link: { kind: "visit", id: id(12) } },
  ];
}
