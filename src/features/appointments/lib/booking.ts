// Relative (not "@/") so Node's test runner can import this file.
import { addDays, clinicNow } from "../../patients/lib/clinic-time.ts";

import type { AppointmentStatus, AppointmentView, DoctorView, Slot } from "../api/appointments";

/* Booking and visit rules mirrored from the server (plan 29). The server stays the authority;
these only decide what the app offers. Pure, so they are unit-tested. */

/** Same window as the server: clinic today … today + 90 days. */
export const MAX_DAYS_AHEAD = 90;

/** Clinic dates from today, `count` long, never past the booking window. */
export function bookingDates(today: string, count: number, offset = 0): string[] {
  const out: string[] = [];
  for (let i = offset; i < offset + count && i <= MAX_DAYS_AHEAD; i++) out.push(addDays(today, i));
  return out;
}

/** "09:15:00" or "09:15" → "09:15", the server's HH:MM booking format. */
export function toStartTime(time: string): string {
  return time.slice(0, 5);
}

export type SlotGroup = { label: "Morning" | "Afternoon" | "Evening"; slots: Slot[] };

/** Morning before 12:00, afternoon before 17:00, evening after. Empty groups are dropped. */
export function groupSlots(slots: readonly Slot[]): SlotGroup[] {
  const groups: SlotGroup[] = [
    { label: "Morning", slots: [] },
    { label: "Afternoon", slots: [] },
    { label: "Evening", slots: [] },
  ];
  for (const slot of slots) {
    const hour = Number(slot.startTime.slice(0, 2));
    groups[hour < 12 ? 0 : hour < 17 ? 1 : 2]!.slots.push(slot);
  }
  return groups.filter((g) => g.slots.length > 0);
}

/** The server's rule: only a scheduled visit that has not started yet (clinic time) can change. */
export function isChangeable(a: Pick<AppointmentView, "status" | "date" | "startTime">, now: Date): boolean {
  if (a.status !== "scheduled") return false;
  const { date, hour, minute } = clinicNow(now);
  if (a.date !== date) return a.date > date;
  const [h = 0, m = 0] = a.startTime.split(":").map(Number);
  return h * 60 + m > hour * 60 + minute;
}

export type VisitTab = "upcoming" | "past";

/** Query for a My Visits tab. Upcoming: scheduled from today, soonest first. Past: everything up to
 * today, newest first (plan 39a: so today's visit shows "With the doctor" or "Completed" right away). */
export function visitQuery(tab: VisitTab, today: string, page: number, pageSize = 20) {
  return tab === "upcoming"
    ? { status: "scheduled" as AppointmentStatus, from: today, order: "asc" as const, page, pageSize }
    : { to: today, order: "desc" as const, page, pageSize };
}

/** Upcoming drops a scheduled visit today that has already started (it is no longer upcoming). */
export function upcomingOnly(list: readonly AppointmentView[], now: Date): AppointmentView[] {
  return list.filter((a) => isChangeable(a, now));
}

/** Past tab rows: everything except visits that are still upcoming (those stay on the Upcoming tab). */
export function pastOnly(list: readonly AppointmentView[], now: Date): AppointmentView[] {
  return list.filter((a) => !isChangeable(a, now));
}

/** Filters loaded doctors by free text (name or speciality) and an exact speciality chip. */
export function filterDoctors(list: readonly DoctorView[], text: string, specialization: string | null): DoctorView[] {
  const q = text.trim().toLowerCase();
  return list.filter(
    (d) =>
      d.isActive &&
      (!specialization || d.specialization === specialization) &&
      (!q || d.fullName.toLowerCase().includes(q) || d.specialization.toLowerCase().includes(q)),
  );
}

/** Distinct specialities, alphabetical, for the filter chips. */
export function specializations(list: readonly DoctorView[]): string[] {
  return [...new Set(list.filter((d) => d.isActive).map((d) => d.specialization))].sort((a, b) => a.localeCompare(b));
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  in_consultation: "With the doctor",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "Missed",
  rescheduled: "Moved",
};
