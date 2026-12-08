/* Pure helpers for the Doctor patient pages (plan 38d). Unit-tested.
The directory follows the server's own rule for which patients a doctor may open
(backend patients.repository CARE_STATUSES and CARE_WINDOW_YEARS): a scheduled, completed or
no-show visit with this doctor dated within the last year (upcoming visits included). So every
patient listed here can actually be opened; cancelled or moved visits alone don't count. */
import type { AppointmentStatus } from "../api/types";
import { isFutureScheduled } from "./dashboard.ts";

export const CARE_STATUSES: readonly AppointmentStatus[] = ["scheduled", "in_consultation", "completed", "no_show"];

/** The same calendar rule as the server's addYears: same day a year earlier, clamped to month end. */
export function careSince(today: string): string {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const year = y - 1;
  const lastDay = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, lastDay)).padStart(2, "0")}`;
}

type Row = { id: string; date: string; startTime: string; status: AppointmentStatus; patient?: { id: string; fullName: string } };

export type DirectoryEntry = {
  id: string;
  fullName: string;
  /** Visits that count for care (scheduled, completed, no-show) in the window. */
  visits: number;
  /** The soonest scheduled visit that hasn't started (clinic time), if any. */
  next: { id: string; date: string; startTime: string } | null;
  /** The most recent visit that isn't upcoming, if any. */
  last: { id: string; date: string; startTime: string; status: AppointmentStatus } | null;
};

/** One entry per patient, sorted by name. Rows without a patient, or outside care, are skipped. */
export function buildDirectory(rows: readonly Row[], since: string, now: Date): DirectoryEntry[] {
  const byId = new Map<string, DirectoryEntry>();
  for (const r of rows) {
    if (!r.patient || !CARE_STATUSES.includes(r.status) || r.date < since) continue;
    const e = byId.get(r.patient.id) ?? { id: r.patient.id, fullName: r.patient.fullName, visits: 0, next: null, last: null };
    e.visits++;
    const key = r.date + r.startTime;
    if (isFutureScheduled(r, now)) {
      if (!e.next || key < e.next.date + e.next.startTime) e.next = { id: r.id, date: r.date, startTime: r.startTime };
    } else if (!e.last || key > e.last.date + e.last.startTime) {
      e.last = { id: r.id, date: r.date, startTime: r.startTime, status: r.status };
    }
    byId.set(r.patient.id, e);
  }
  return [...byId.values()].sort((a, b) => a.fullName.localeCompare(b.fullName) || a.id.localeCompare(b.id));
}

/** Name search on the device, over the complete directory (case and extra spaces ignored). */
export function searchDirectory<T extends { fullName: string }>(entries: readonly T[], text: string): T[] {
  const q = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return [...entries];
  return entries.filter((e) => e.fullName.toLowerCase().replace(/\s+/g, " ").includes(q));
}

/** What the Doctor workspace may show of a patient record: never medical notes, email or address. */
export type DoctorPatient = { id: string; fullName: string; phone: string | null; dateOfBirth: string; gender: "male" | "female" | "other" | null };

export function toDoctorPatient(raw: Record<string, unknown>): DoctorPatient {
  const gender = raw.gender === "male" || raw.gender === "female" || raw.gender === "other" ? raw.gender : null;
  return {
    id: String(raw.id),
    fullName: String(raw.fullName),
    phone: typeof raw.phone === "string" && raw.phone ? raw.phone : null,
    dateOfBirth: String(raw.dateOfBirth),
    gender,
  };
}

/** Splits visits into upcoming (scheduled, not started, soonest first) and previous (the rest, newest first). */
export function splitVisits<T extends { date: string; startTime: string; status: AppointmentStatus }>(
  visits: readonly T[],
  now: Date,
): { upcoming: T[]; previous: T[] } {
  const upcoming = visits.filter((v) => isFutureScheduled(v, now)).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const previous = visits.filter((v) => !isFutureScheduled(v, now)).sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
  return { upcoming, previous };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A full calendar date with the year, e.g. "14 Mar 1990" (for dates of birth). */
export function formatFullDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1] ?? ""} ${y}`;
}
