/* Development demo mode only (plan 33). A line-for-line port of the server's free-slot rules in
backend/src/modules/doctors/doctors.availability.ts (computeFreeSlots) and the time helpers it uses
from backend/src/utils/clinic-time.ts. Parity with the server is checked by test/demo-clinic.test.ts
(the backend's own availability cases) and an offline 500-case comparison. The real app path never
uses this: free times come from the server. No imports, so Node's test runner can load it. */

/* On the clinic's current day, a slot must start strictly later than now + this many minutes. */
export const BOOKING_CUTOFF_MINUTES = 15;

export type DemoSlot = { startTime: string; endTime: string };

export type DemoAvailabilityInput = {
  isActive: boolean;
  blocks: { startTime: string; endTime: string; slotDurationMinutes: number }[];
  onDayOff: boolean;
  booked: { startTime: string; endTime: string }[];
  date: string;
  today: string;
  nowMinutes: number;
};

/** "09:30" or "09:30:00" → 570 (same as the server). */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

/** 570 → "09:30": slots use "HH:MM", exactly as the server's availability route returns them. */
export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** "09:30" → "09:30:00": appointment rows carry Postgres time values, as the server sends them. */
export function toDbTime(time: string): string {
  return `${time.slice(0, 5)}:00`;
}

export function computeDemoFreeSlots(input: DemoAvailabilityInput): DemoSlot[] {
  if (!input.isActive || input.onDayOff || input.date < input.today) return [];

  const booked = input.booked.map((b) => [timeToMinutes(b.startTime), timeToMinutes(b.endTime)] as const);
  const earliest = input.date === input.today ? input.nowMinutes + BOOKING_CUTOFF_MINUTES : -1;

  const byStart = new Map<number, number>();
  for (const block of input.blocks) {
    const step = block.slotDurationMinutes;
    if (!Number.isInteger(step) || step <= 0) continue;
    const blockEnd = timeToMinutes(block.endTime);
    for (let start = timeToMinutes(block.startTime); start + step <= blockEnd; start += step) {
      const end = start + step;
      if (start <= earliest) continue;
      if (booked.some(([bStart, bEnd]) => start < bEnd && bStart < end)) continue;
      if (!byStart.has(start)) byStart.set(start, end);
    }
  }

  return [...byStart.entries()]
    .sort(([a], [b]) => a - b)
    .map(([start, end]) => ({ startTime: minutesToTime(start), endTime: minutesToTime(end) }));
}

/** Weekday of a YYYY-MM-DD date, 0 = Sunday … 6 = Saturday (independent of time zone). */
export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** Up to two other free times on the same day: the next ones after the requested time, otherwise the earliest. */
export function alternativesFor(slots: DemoSlot[], startTime: string): DemoSlot[] {
  const others = slots.filter((s) => s.startTime !== startTime);
  const later = others.filter((s) => s.startTime > startTime);
  return (later.length > 0 ? later : others).slice(0, 2);
}
