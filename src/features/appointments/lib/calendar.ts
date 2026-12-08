// Relative (not "@/") so Node's test runner can import this file.
import { addDays } from "../../patients/lib/clinic-time.ts";

import { MAX_DAYS_AHEAD } from "./booking.ts";

/* The month calendar on a doctor's profile (plan 54). Pure, so it is unit-tested. Which dates have
free times always comes from the server (GET /doctors/:id/availability/month); this only lays out
the month and decides what a cell looks like. */

export const WEEKDAY_INITIALS = ["M", "T", "W", "T", "F", "S", "S"] as const;
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-12-14" → "2026-12". */
export const monthOf = (date: string) => date.slice(0, 7);

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Weeks of seven cells, Monday first. Blank cells (before the 1st, after the last day) are null. */
export function monthGrid(month: string): (string | null)[][] {
  const first = new Date(`${month}-01T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const lead = (first + 6) % 7; // Monday-first offset
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth(month); d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The months the booking window touches, from today's month to the month of today + 90 days. */
export function bookableMonths(today: string): string[] {
  const last = monthOf(addDays(today, MAX_DAYS_AHEAD));
  const out: string[] = [];
  let month = monthOf(today);
  while (month <= last) {
    out.push(month);
    month = monthOf(addDays(`${month}-01`, 32));
  }
  return out;
}

export function monthTitle(month: string): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/**
 * past / outside: before today or after the 90-day window (never selectable).
 * loading: inside the window, the month's counts haven't arrived yet (selectable; slots load on tap).
 * full: the server reports no free time. free: at least one.
 */
export type DayState = "past" | "outside" | "loading" | "full" | "free";

export function dayState(date: string, today: string, freeSlots: ReadonlyMap<string, number> | null): DayState {
  if (date < today) return "past";
  if (date > addDays(today, MAX_DAYS_AHEAD)) return "outside";
  if (!freeSlots) return "loading";
  return (freeSlots.get(date) ?? 0) > 0 ? "free" : "full";
}

export const isSelectable = (state: DayState) => state === "free" || state === "loading";

/** "Monday 14 December, 3 free times" — what a screen reader says for a cell. */
export function dayLabel(date: string, state: DayState, free?: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  const base = `${WEEKDAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH_NAMES[d.getUTCMonth()]}`;
  switch (state) {
    case "past":
      return `${base}, past`;
    case "outside":
      return `${base}, not open for booking yet`;
    case "loading":
      return base;
    case "full":
      return `${base}, no free times`;
    case "free":
      return `${base}, ${free === 1 ? "1 free time" : `${free ?? 0} free times`}`;
  }
}

/** The first date to select in a month: the selected date if it's there, else the first free date,
 * else today if it's in the month, else the first day of the window in that month. */
export function firstPick(month: string, today: string, selected: string, freeSlots: ReadonlyMap<string, number> | null): string {
  if (monthOf(selected) === month) return selected;
  const days = monthGrid(month).flat().filter((d): d is string => d !== null && isSelectable(dayState(d, today, freeSlots)));
  const free = days.find((d) => dayState(d, today, freeSlots) === "free");
  return free ?? days[0] ?? (monthOf(today) === month ? today : `${month}-01`);
}
