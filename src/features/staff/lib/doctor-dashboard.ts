/* Pure helpers for the Doctor overview (plan 38b). No imports beyond types, so Node tests can load
them. Clinic-time rules (Upcoming, today) come from lib/dashboard.ts and are not repeated here. */

/** Completed visits today, counted only from the complete list of today's rows. */
export function completedToday(day: { rows: readonly { status: string }[]; complete: boolean }): number | null {
  return day.complete ? day.rows.filter((r) => r.status === "completed").length : null;
}
