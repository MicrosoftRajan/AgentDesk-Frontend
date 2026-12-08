/* Clinic-time helpers. The clinic runs on India time (AGENTS.md); these never use the device zone. */

export const CLINIC_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330; // India has no daylight saving.

/** The clinic's wall clock for an instant: date (YYYY-MM-DD), hour, minute. */
export function clinicNow(now: Date): { date: string; hour: number; minute: number } {
  const shifted = new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000);
  return {
    date: shifted.toISOString().slice(0, 10),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type Greeting = "Good morning" | "Good afternoon" | "Good evening";

/** Morning 05:00–11:59, afternoon 12:00–16:59, evening otherwise (clinic time). */
export function greeting(now: Date): Greeting {
  const { hour } = clinicNow(now);
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** "10:30 AM" from "10:30" or "10:30:00". */
export function formatTime(time: string): string {
  const [h = 0, m = 0] = time.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "Today", "Tomorrow", "Yesterday", or "Mon, 8 Dec" (adds the year when it differs). */
export function formatDay(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${date}T00:00:00Z`);
  const label = `${WEEKDAYS[d.getUTCDay()]!.slice(0, 3)}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${date.slice(0, 4)}`;
}

/** "Tomorrow · 10:30 AM". */
export function formatVisit(date: string, startTime: string, today: string): string {
  return `${formatDay(date, today)} · ${formatTime(startTime)}`;
}

/** "Tuesday, 2 December" for the welcome line. */
export function formatLongDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** The first scheduled visit that has not started yet (clinic time). Input is sorted ascending. */
export function pickUpcoming<T extends { date: string; startTime: string; status: string }>(
  appointments: readonly T[],
  now: Date,
): T | null {
  const { date: today, hour, minute } = clinicNow(now);
  const nowTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return (
    appointments.find(
      (a) => a.status === "scheduled" && (a.date > today || (a.date === today && a.startTime.slice(0, 5) > nowTime)),
    ) ?? null
  );
}
