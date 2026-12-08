/* Calendar maths for the date-range picker (plan 35 D3). Clinic dates are plain YYYY-MM-DD
strings; nothing here uses the device time zone. Pure, so it is unit-tested. */

/** The server's longest list range (appointments.validation MAX_RANGE_DAYS). */
export const MAX_RANGE_DAYS = 366;

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date written as YYYY-MM-DD. */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = ISO.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

/** Whole days from `a` to `b` (negative when b is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / 86_400_000);
}

/** A from–to range the server accepts: both real dates, from ≤ to, at most MAX_RANGE_DAYS apart. */
export function isValidRange(from: unknown, to: unknown): boolean {
  if (!isIsoDate(from) || !isIsoDate(to)) return false;
  const span = daysBetween(from, to);
  return span >= 0 && span <= MAX_RANGE_DAYS;
}

export type Month = { year: number; month: number }; // month 1–12

export function monthOf(iso: string): Month {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) };
}

export function addMonths(m: Month, n: number): Month {
  const index = m.year * 12 + (m.month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Weeks (Sunday first) of a month; cells outside the month are null. */
export function monthGrid({ year, month }: Month): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: first }, () => null),
    ...Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function monthLabel({ year, month }: Month): string {
  return `${MONTHS[month - 1]} ${year}`;
}

/**
 * Range selection by taps: the first tap starts a range, the second ends it (in either order).
 * A third tap starts over. A tap that would make the range too long starts over from that day.
 */
export function pickDay(
  current: { from: string | null; to: string | null },
  day: string,
): { from: string; to: string | null } {
  if (!current.from || current.to) return { from: day, to: null };
  const [from, to] = current.from <= day ? [current.from, day] : [day, current.from];
  return isValidRange(from, to) ? { from, to } : { from: day, to: null };
}
