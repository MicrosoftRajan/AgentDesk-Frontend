/* Sample schedule editing for the Doctor workspace (plan 38e, decision 2). Development demo mode
only: pure functions over the Doctor sample store. They never call the backend; real weekly hours
and days off stay read-only (there is no API to change them).

- Weekly hours: blocks of "HH:MM"–"HH:MM" on a weekday (0 = Sunday … 6 = Saturday), clinic time.
  A block must be at least one slot long and may not overlap another block on the same weekday.
- Days off: a first and last day (inclusive), today or later, at most 366 days long, with a reason
  (required, up to 200 characters). Periods may not overlap.
- Existing sample visits are never moved or cancelled by an edit; the screen lists any scheduled
  visit that now falls outside the hours or on a day off, so the doctor can deal with it. */
import { clinicNow } from "../../patients/lib/clinic-time.ts";
import { hasStarted, type Done, type Refusal } from "./rules.ts";
import { DATE_RE, TIME_RE, toMinutes, weekdayOf } from "./slots.ts";
import type { SampleDayOff, SampleVisit, StaffDemoState, WeeklyBlock } from "./types.ts";

export const REASON_MAX = 200;
export const MAX_DAY_OFF_DAYS = 366;

const refuse = (code: Refusal["code"], message: string): Refusal => ({ ok: false, code, message });

function blocksOf(state: StaffDemoState, doctorId: string): readonly WeeklyBlock[] {
  return state.hours[doctorId] ?? [];
}

function sameBlock(a: WeeklyBlock, b: WeeklyBlock): boolean {
  return a.weekday === b.weekday && a.start === b.start && a.end === b.end;
}

function sortBlocks(blocks: WeeklyBlock[]): WeeklyBlock[] {
  return blocks.sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start));
}

/** Checks one block against the others on its weekday. */
function checkBlock(state: StaffDemoState, doctorId: string, block: WeeklyBlock, others: readonly WeeklyBlock[]): Refusal | null {
  const doctor = state.doctors.find((d) => d.id === doctorId);
  if (!doctor) return refuse("NOT_FOUND", "That sample doctor doesn't exist.");
  if (!Number.isInteger(block.weekday) || block.weekday < 0 || block.weekday > 6) return refuse("INVALID_INPUT", "Pick a day of the week.");
  if (!TIME_RE.test(block.start) || !TIME_RE.test(block.end)) return refuse("INVALID_INPUT", "Enter times as HH:MM, for example 09:00.");
  if (toMinutes(block.end) - toMinutes(block.start) < doctor.slotMinutes) {
    return refuse("INVALID_INPUT", `The end must be at least ${doctor.slotMinutes} minutes after the start.`);
  }
  const clash = others.find((o) => o.weekday === block.weekday && toMinutes(block.start) < toMinutes(o.end) && toMinutes(o.start) < toMinutes(block.end));
  if (clash) return refuse("INVALID_INPUT", `That overlaps ${clash.start}–${clash.end} on the same day.`);
  return null;
}

function withBlocks(state: StaffDemoState, doctorId: string, blocks: WeeklyBlock[]): StaffDemoState {
  return { ...state, hours: { ...state.hours, [doctorId]: sortBlocks(blocks) } };
}

export function addHours(state: StaffDemoState, doctorId: string, block: WeeklyBlock): Done | Refusal {
  const current = blocksOf(state, doctorId);
  const bad = checkBlock(state, doctorId, block, current);
  if (bad) return bad;
  return { ok: true, state: withBlocks(state, doctorId, [...current, { ...block }]) };
}

export function updateHours(state: StaffDemoState, doctorId: string, from: WeeklyBlock, to: WeeklyBlock): Done | Refusal {
  const current = blocksOf(state, doctorId);
  if (!current.some((b) => sameBlock(b, from))) return refuse("NOT_FOUND", "Those hours no longer exist.");
  const others = current.filter((b) => !sameBlock(b, from));
  const bad = checkBlock(state, doctorId, to, others);
  if (bad) return bad;
  return { ok: true, state: withBlocks(state, doctorId, [...others, { ...to }]) };
}

export function removeHours(state: StaffDemoState, doctorId: string, block: WeeklyBlock): Done | Refusal {
  const current = blocksOf(state, doctorId);
  if (!current.some((b) => sameBlock(b, block))) return refuse("NOT_FOUND", "Those hours no longer exist.");
  return { ok: true, state: withBlocks(state, doctorId, current.filter((b) => !sameBlock(b, block))) };
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export function addDayOff(
  state: StaffDemoState,
  doctorId: string,
  input: { startDate: string; endDate: string; reason: string },
  now: Date,
): (Done & { dayOff: SampleDayOff }) | Refusal {
  if (!state.doctors.some((d) => d.id === doctorId)) return refuse("NOT_FOUND", "That sample doctor doesn't exist.");
  const { startDate, endDate } = input;
  const reason = input.reason.trim();
  if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) return refuse("INVALID_INPUT", "Pick the first and last day.");
  if (endDate < startDate) return refuse("INVALID_INPUT", "The last day is before the first day.");
  if (startDate < clinicNow(now).date) return refuse("OUTSIDE_WINDOW", "A day off can't start in the past.");
  if (daysBetween(startDate, endDate) + 1 > MAX_DAY_OFF_DAYS) return refuse("OUTSIDE_WINDOW", `A day off can be at most ${MAX_DAY_OFF_DAYS} days long.`);
  if (!reason) return refuse("INVALID_INPUT", "Add a reason.");
  if (reason.length > REASON_MAX) return refuse("INVALID_INPUT", `Keep the reason under ${REASON_MAX} characters.`);
  const current = state.daysOff?.[doctorId] ?? [];
  const clash = current.find((o) => startDate <= o.endDate && o.startDate <= endDate);
  if (clash) return refuse("INVALID_INPUT", `That overlaps an existing day off (${clash.startDate} – ${clash.endDate}).`);
  const dayOff: SampleDayOff = { id: `off-${state.seq}`, startDate, endDate, reason };
  const list = [...current, dayOff].sort((a, b) => a.startDate.localeCompare(b.startDate));
  return { ok: true, state: { ...state, seq: state.seq + 1, daysOff: { ...state.daysOff, [doctorId]: list } }, dayOff };
}

export function removeDayOff(state: StaffDemoState, doctorId: string, id: string): Done | Refusal {
  const current = state.daysOff?.[doctorId] ?? [];
  if (!current.some((o) => o.id === id)) return refuse("NOT_FOUND", "That day off no longer exists.");
  return { ok: true, state: { ...state, daysOff: { ...state.daysOff, [doctorId]: current.filter((o) => o.id !== id) } } };
}

/** The sample doctor's days off that haven't ended yet, soonest first. */
export function currentDaysOff(state: StaffDemoState, doctorId: string, now: Date): SampleDayOff[] {
  const today = clinicNow(now).date;
  return (state.daysOff?.[doctorId] ?? []).filter((o) => o.endDate >= today);
}

/** Scheduled visits that haven't started but now fall on a day off or outside the weekly hours. */
export function visitsNeedingAttention(state: StaffDemoState, doctorId: string, now: Date): SampleVisit[] {
  const blocks = blocksOf(state, doctorId);
  const off = state.daysOff?.[doctorId] ?? [];
  return state.visits
    .filter((v) => v.doctorId === doctorId && v.status === "scheduled" && !hasStarted(v, now))
    .filter((v) => {
      if (off.some((o) => o.startDate <= v.date && v.date <= o.endDate)) return true;
      const s = toMinutes(v.startTime);
      const e = toMinutes(v.endTime);
      return !blocks.some((b) => b.weekday === weekdayOf(v.date) && toMinutes(b.start) <= s && e <= toMinutes(b.end));
    })
    .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
}
