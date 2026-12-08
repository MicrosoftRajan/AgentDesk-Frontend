/* Free-time maths for the staff sample store (plan 36a). It is a separate copy of the clinic's
booking rules, so it does not depend on patient fixtures:
- Slots step through each block of weekly hours by the doctor's slot length.
- A slot is hidden if it overlaps any visit that holds the doctor's time.
- On the clinic's current day, a slot must start more than 15 minutes from now.
- Dates run from today up to 90 days ahead.
Everything is in clinic time (Asia/Kolkata). */
import { addDays, clinicNow } from "../../patients/lib/clinic-time.ts";
import type { Slot, WeeklyBlock } from "./types.ts";

export const BOOKING_CUTOFF_MINUTES = 15;
export const BOOKING_WINDOW_DAYS = 90;

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function toMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
}

export function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** The clinic's date and minute of the day. */
export function clinicMinute(now: Date): { date: string; minutes: number } {
  const c = clinicNow(now);
  return { date: c.date, minutes: c.hour * 60 + c.minute };
}

export function inBookingWindow(date: string, now: Date): boolean {
  const today = clinicNow(now).date;
  return DATE_RE.test(date) && date >= today && date <= addDays(today, BOOKING_WINDOW_DAYS);
}

export type FreeSlotsInput = {
  date: string;
  now: Date;
  blocks: readonly WeeklyBlock[];
  slotMinutes: number;
  /** Visits that hold the doctor's time on that date. */
  booked: readonly Slot[];
};

export function freeSlots({ date, now, blocks, slotMinutes, booked }: FreeSlotsInput): Slot[] {
  if (!inBookingWindow(date, now) || slotMinutes <= 0) return [];
  const { date: today, minutes: nowMinutes } = clinicMinute(now);
  const weekday = weekdayOf(date);
  const starts = new Set<number>();
  for (const block of blocks) {
    if (block.weekday !== weekday) continue;
    const end = toMinutes(block.end);
    for (let s = toMinutes(block.start); s + slotMinutes <= end; s += slotMinutes) starts.add(s);
  }
  const taken = booked.map((b) => [toMinutes(b.startTime), toMinutes(b.endTime)] as const);
  return [...starts]
    .sort((a, b) => a - b)
    .filter((s) => date !== today || s > nowMinutes + BOOKING_CUTOFF_MINUTES)
    .filter((s) => !taken.some(([bs, be]) => s < be && bs < s + slotMinutes))
    .map((s) => ({ startTime: toTime(s), endTime: toTime(s + slotMinutes) }));
}

/** Up to two free slots after the asked-for time, or else the earliest two. */
export function alternativesFor(slots: readonly Slot[], startTime: string): Slot[] {
  const later = slots.filter((s) => s.startTime > startTime);
  return (later.length > 0 ? later : slots).slice(0, 2);
}
