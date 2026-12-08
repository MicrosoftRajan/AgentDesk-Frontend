/* Appointment list filters (plan 35b). Kept in the URL as plain strings so they survive opening a
visit and coming back. Every value is checked here before it reaches a request; the server checks
it again. Pure, so it is unit-tested. */
import type { AppointmentStatus } from "../api/types";
import type { AppointmentListQuery } from "../api/appointments";
import { addDays } from "../../patients/lib/clinic-time.ts";
import { isValidRange } from "./calendar.ts";

export const RANGES = ["today", "tomorrow", "next7", "upcoming", "past7", "past30", "custom"] as const;
export type RangePreset = (typeof RANGES)[number];

export const RANGE_LABELS: Record<RangePreset, string> = {
  today: "Today",
  tomorrow: "Tomorrow",
  next7: "Next 7 days",
  upcoming: "All upcoming",
  past7: "Past 7 days",
  past30: "Past 30 days",
  custom: "Custom",
};

const STATUSES: readonly AppointmentStatus[] = ["scheduled", "in_consultation", "completed", "no_show", "cancelled", "rescheduled"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AppointmentFilters = {
  range: RangePreset;
  /** Custom range only: clinic dates, from ≤ to, at most 366 days apart. */
  from: string | null;
  to: string | null;
  status: AppointmentStatus | null;
  doctorId: string | null;
  patientId: string | null;
  page: number;
};

export const DEFAULT_FILTERS: AppointmentFilters = {
  range: "today",
  from: null,
  to: null,
  status: null,
  doctorId: null,
  patientId: null,
  page: 1,
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** URL params → filters. Anything unknown or malformed falls back to the default. */
export function parseFilters(params: Record<string, string | string[] | undefined>): AppointmentFilters {
  const range = one(params.range);
  const status = one(params.status);
  const doctorId = one(params.doctor);
  const patientId = one(params.patient);
  const page = Number(one(params.page));
  const from = one(params.from);
  const to = one(params.to);
  // A custom range needs a valid from–to pair; otherwise fall back to the default range.
  const customOk = range === "custom" && isValidRange(from, to);
  const known = (RANGES as readonly string[]).includes(range ?? "") && range !== "custom";
  return {
    range: customOk ? "custom" : known ? (range as RangePreset) : DEFAULT_FILTERS.range,
    from: customOk ? from! : null,
    to: customOk ? to! : null,
    status: (STATUSES as readonly string[]).includes(status ?? "") ? (status as AppointmentStatus) : null,
    doctorId: doctorId && UUID.test(doctorId) ? doctorId : null,
    patientId: patientId && UUID.test(patientId) ? patientId : null,
    page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1,
  };
}

/** Filters → URL params. Defaults are left out (undefined clears the param). */
export function filtersToParams(f: AppointmentFilters): Record<string, string | undefined> {
  return {
    range: f.range === DEFAULT_FILTERS.range ? undefined : f.range,
    from: f.range === "custom" ? (f.from ?? undefined) : undefined,
    to: f.range === "custom" ? (f.to ?? undefined) : undefined,
    status: f.status ?? undefined,
    doctor: f.doctorId ?? undefined,
    patient: f.patientId ?? undefined,
    page: f.page > 1 ? String(f.page) : undefined,
  };
}

/** A preset (or the custom pair) as clinic dates. Upcoming ranges read soonest first; past ranges newest first. */
export function rangeDates(
  range: RangePreset,
  today: string,
  custom: { from: string | null; to: string | null } = { from: null, to: null },
): { from?: string; to?: string; order: "asc" | "desc" } {
  switch (range) {
    case "custom":
      // A range entirely in the past reads newest first, like the past presets.
      if (custom.from && custom.to) return { from: custom.from, to: custom.to, order: custom.to < today ? "desc" : "asc" };
      return { from: today, to: today, order: "asc" };
    case "today":
      return { from: today, to: today, order: "asc" };
    case "tomorrow":
      return { from: addDays(today, 1), to: addDays(today, 1), order: "asc" };
    case "next7":
      return { from: today, to: addDays(today, 6), order: "asc" };
    case "upcoming":
      return { from: today, order: "asc" };
    case "past7":
      return { from: addDays(today, -7), to: addDays(today, -1), order: "desc" };
    case "past30":
      return { from: addDays(today, -30), to: addDays(today, -1), order: "desc" };
  }
}

export const LIST_PAGE_SIZE = 20;

/** The request for one page of the list. */
export function toListQuery(f: AppointmentFilters, today: string, pageSize = LIST_PAGE_SIZE): AppointmentListQuery {
  return {
    ...rangeDates(f.range, today, f),
    status: f.status ?? undefined,
    doctorId: f.doctorId ?? undefined,
    patientId: f.patientId ?? undefined,
    page: f.page,
    pageSize,
  };
}

/** Changing any filter goes back to page 1. Choosing a preset range clears the custom dates. */
export function withFilter(f: AppointmentFilters, change: Partial<Omit<AppointmentFilters, "page">>): AppointmentFilters {
  const next = { ...f, ...change, page: 1 };
  return next.range === "custom" ? next : { ...next, from: null, to: null };
}
