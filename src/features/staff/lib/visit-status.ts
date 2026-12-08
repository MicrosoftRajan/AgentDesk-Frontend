/* Which visit-status buttons a doctor sees (plan 39a). Mirrors the server's visitStatusRefusal so the
screen only offers moves the server would accept; the server still decides every request. Clinic
time is Asia/Kolkata. Pure, unit-tested. */
import type { AppointmentStatus } from "../api/types";
import { clinicNow } from "../../patients/lib/clinic-time.ts";

export type VisitTarget = "in_consultation" | "completed" | "no_show";

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export function visitActions(visit: { status: AppointmentStatus; date: string; startTime: string }, now: Date): VisitTarget[] {
  const c = clinicNow(now);
  const nowMinutes = c.hour * 60 + c.minute;
  if (visit.status === "in_consultation") return visit.date <= c.date ? ["completed"] : [];
  if (visit.status !== "scheduled" || visit.date !== c.date) return [];
  return minutes(visit.startTime) <= nowMinutes ? ["in_consultation", "no_show"] : ["in_consultation"];
}

export const VISIT_ACTION_LABELS: Record<VisitTarget, string> = {
  in_consultation: "Start consultation",
  completed: "Mark completed",
  no_show: "Mark as no-show",
};

export const VISIT_ACTION_DONE: Record<VisitTarget, string> = {
  in_consultation: "Consultation started",
  completed: "Visit completed",
  no_show: "Marked as no-show",
};
