/// <reference types="node" />
/* Patient dashboard helpers (plan 27). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AppointmentView } from "../src/features/patients/api/types.ts";
import { activityKind, toActivity } from "../src/features/patients/lib/activity.ts";
import {
  clinicNow,
  formatDay,
  formatTime,
  formatVisit,
  greeting,
  pickUpcoming,
} from "../src/features/patients/lib/clinic-time.ts";
import { firstName, formatFee, layoutFor } from "../src/features/patients/lib/layout.ts";

/* An instant given as India wall-clock time. */
const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

const visit = (over: Partial<AppointmentView> = {}): AppointmentView => ({
  id: "a1",
  date: "2026-12-03",
  startTime: "10:30:00",
  endTime: "10:45:00",
  status: "scheduled",
  reason: null,
  rescheduledFrom: null,
  doctor: { id: "d1", fullName: "Doctor One", specialization: "General" },
  ...over,
});

describe("clinic time", () => {
  it("reads the clinic date in India time, not UTC", () => {
    // 20:00 UTC on the 1st is 01:30 on the 2nd in India.
    assert.deepEqual(clinicNow(new Date("2026-12-01T20:00:00Z")), { date: "2026-12-02", hour: 1, minute: 30 });
  });

  it("greets by India time at the boundaries", () => {
    assert.equal(greeting(ist("2026-12-02", "04:59")), "Good evening");
    assert.equal(greeting(ist("2026-12-02", "05:00")), "Good morning");
    assert.equal(greeting(ist("2026-12-02", "11:59")), "Good morning");
    assert.equal(greeting(ist("2026-12-02", "12:00")), "Good afternoon");
    assert.equal(greeting(ist("2026-12-02", "16:59")), "Good afternoon");
    assert.equal(greeting(ist("2026-12-02", "17:00")), "Good evening");
  });

  it("formats times and relative days", () => {
    assert.equal(formatTime("00:05"), "12:05 AM");
    assert.equal(formatTime("10:30:00"), "10:30 AM");
    assert.equal(formatTime("12:00"), "12:00 PM");
    assert.equal(formatTime("17:45"), "5:45 PM");
    assert.equal(formatDay("2026-12-02", "2026-12-02"), "Today");
    assert.equal(formatDay("2026-12-03", "2026-12-02"), "Tomorrow");
    assert.equal(formatDay("2026-12-01", "2026-12-02"), "Yesterday");
    assert.equal(formatDay("2026-12-08", "2026-12-02"), "Tue, 8 Dec");
    assert.equal(formatDay("2027-01-04", "2026-12-31"), "Mon, 4 Jan 2027");
    assert.equal(formatVisit("2026-12-03", "10:30:00", "2026-12-02"), "Tomorrow · 10:30 AM");
  });

  it("picks the first scheduled visit that has not started", () => {
    const now = ist("2026-12-02", "11:00");
    const earlierToday = visit({ id: "past", date: "2026-12-02", startTime: "09:00:00" });
    const laterToday = visit({ id: "later", date: "2026-12-02", startTime: "15:00:00" });
    const tomorrow = visit({ id: "tomorrow" });
    assert.equal(pickUpcoming([earlierToday, laterToday, tomorrow], now)?.id, "later");
    assert.equal(pickUpcoming([earlierToday], now), null);
    assert.equal(pickUpcoming([visit({ status: "cancelled" })], now), null);
  });
});

describe("recent activity", () => {
  it("names what each row says happened", () => {
    assert.equal(activityKind(visit()), "booked");
    assert.equal(activityKind(visit({ rescheduledFrom: "old" })), "rescheduled");
    assert.equal(activityKind(visit({ status: "cancelled" })), "cancelled");
    assert.equal(activityKind(visit({ status: "completed" })), "completed");
    assert.equal(activityKind(visit({ status: "no_show" })), "missed");
  });

  it("shows one item per reschedule, dropping the replaced row", () => {
    const old = visit({ id: "old", status: "rescheduled" });
    const moved = visit({ id: "new", rescheduledFrom: "old", date: "2026-12-05" });
    const items = toActivity([moved, old]);
    assert.deepEqual(
      items.map((i) => [i.appointmentId, i.kind]),
      [["new", "rescheduled"]],
    );
    // Without its replacement in view, the old row still shows.
    assert.equal(toActivity([old])[0]?.kind, "rescheduled");
  });
});

describe("layout", () => {
  it("chooses navigation and columns by width", () => {
    assert.deepEqual(layoutFor(390), { nav: "tabs", columns: 1, quickColumns: 2 });
    assert.deepEqual(layoutFor(767), { nav: "tabs", columns: 1, quickColumns: 2 });
    assert.deepEqual(layoutFor(834), { nav: "rail", columns: 1, quickColumns: 3 });
    assert.deepEqual(layoutFor(1100), { nav: "sidebar", columns: 1, quickColumns: 3 });
    assert.deepEqual(layoutFor(1440), { nav: "sidebar", columns: 2, quickColumns: 3 });
  });

  it("formats names and fees", () => {
    assert.equal(firstName("  Asha  Singh "), "Asha");
    assert.equal(firstName("Mononym"), "Mononym");
    assert.equal(formatFee(1500), "₹1,500");
  });
});
