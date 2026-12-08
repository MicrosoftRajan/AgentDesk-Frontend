/* Pure helpers for the staff dashboards (plan 34). Clinic time is Asia/Kolkata, never the
device zone. Counts are only derived from a complete list of rows; partial pages are refused. */
import type { AppointmentStatus } from "../api/types";
import { addDays, clinicNow } from "../../patients/lib/clinic-time.ts";

type Visit = { date: string; startTime: string; status: AppointmentStatus };

export const STATUS_ORDER: readonly AppointmentStatus[] = ["scheduled", "in_consultation", "completed", "no_show", "cancelled", "rescheduled"];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  in_consultation: "In consultation",
  completed: "Completed",
  no_show: "No-show",
  cancelled: "Cancelled",
  rescheduled: "Rescheduled",
};

/** Today and tomorrow as clinic dates, plus the clinic wall-clock time "HH:MM". */
export function clinicDay(now: Date): { today: string; tomorrow: string; time: string } {
  const { date, hour, minute } = clinicNow(now);
  return {
    today: date,
    tomorrow: addDays(date, 1),
    time: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  };
}

/** A scheduled visit that has not started yet, judged in clinic time. */
export function isFutureScheduled(visit: Visit, now: Date): boolean {
  if (visit.status !== "scheduled") return false;
  const { today, time } = clinicDay(now);
  return visit.date > today || (visit.date === today && visit.startTime.slice(0, 5) > time);
}

/**
 * Pending = scheduled visits that have not started yet: the rest of today (from the complete
 * list of today's rows) plus the server's count of scheduled visits from tomorrow on.
 * Returns null when today's list is incomplete, so no number is shown that could be wrong.
 */
export function pendingCount(
  today: { rows: readonly Visit[]; complete: boolean },
  laterTotal: number,
  now: Date,
): number | null {
  if (!today.complete) return null;
  return today.rows.filter((v) => isFutureScheduled(v, now)).length + laterTotal;
}

/** Count per status, in STATUS_ORDER. Null when the rows are not the whole day. */
export function statusCounts(
  rows: readonly Visit[],
  complete: boolean,
): { status: AppointmentStatus; count: number }[] | null {
  if (!complete) return null;
  return STATUS_ORDER.map((status) => ({ status, count: rows.filter((r) => r.status === status).length }));
}

/** Visits that hold a doctor's time today: scheduled, completed or no-show (not cancelled or moved). */
export function bookingsPerDoctor(
  rows: readonly (Visit & { doctor: { id: string } })[],
  complete: boolean,
): Map<string, number> | null {
  if (!complete) return null;
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (r.status === "cancelled" || r.status === "rescheduled") continue;
    counts.set(r.doctor.id, (counts.get(r.doctor.id) ?? 0) + 1);
  }
  return counts;
}

/** The next `limit` scheduled visits that have not started: rest of today, then later days. Inputs are sorted ascending. */
export function nextUpcoming<T extends Visit>(todayRows: readonly T[], later: readonly T[], now: Date, limit = 5): T[] {
  return [...todayRows.filter((v) => isFutureScheduled(v, now)), ...later].slice(0, limit);
}


/** The single next scheduled visit that has not started (clinic time), or null when there is none. */
export function nextAppointment<T extends Visit>(todayRows: readonly T[], later: readonly T[], now: Date): T | null {
  return nextUpcoming(todayRows, later, now, 1)[0] ?? null;
}
