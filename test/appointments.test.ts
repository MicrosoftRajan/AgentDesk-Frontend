/// <reference types="node" />
/* Appointments flow helpers (plan 29). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AppointmentView, DoctorView } from "../src/features/patients/api/types.ts";
import {
  bookingDates,
  filterDoctors,
  groupSlots,
  isChangeable,
  MAX_DAYS_AHEAD,
  specializations,
  toStartTime,
  upcomingOnly,
  visitQuery,
} from "../src/features/appointments/lib/booking.ts";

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
const doctor = (over: Partial<DoctorView>): DoctorView => ({
  id: "d",
  fullName: "Dr A",
  specialization: "General",
  qualification: "MBBS",
  experienceYears: 1,
  consultationFee: 100,
  isActive: true,
  avatarUrl: null,
  ...over,
});

describe("booking window", () => {
  it("lists clinic dates from today and stops at 90 days", () => {
    assert.deepEqual(bookingDates("2026-12-30", 3), ["2026-12-30", "2026-12-31", "2027-01-01"]);
    const all = bookingDates("2026-12-02", 200);
    assert.equal(all.length, MAX_DAYS_AHEAD + 1);
    assert.equal(all.at(-1), "2027-03-02");
    assert.deepEqual(bookingDates("2026-12-02", 2, 89), ["2027-03-01", "2027-03-02"]);
  });

  it("sends HH:MM to the server", () => {
    assert.equal(toStartTime("09:15:00"), "09:15");
    assert.equal(toStartTime("17:00"), "17:00");
  });

  it("groups slots into morning, afternoon, evening and drops empty groups", () => {
    const groups = groupSlots([
      { startTime: "09:00:00", endTime: "09:15:00" },
      { startTime: "11:45:00", endTime: "12:00:00" },
      { startTime: "17:30:00", endTime: "17:45:00" },
    ]);
    assert.deepEqual(groups.map((g) => [g.label, g.slots.length]), [["Morning", 2], ["Evening", 1]]);
  });
});

describe("changeability (server rule)", () => {
  const now = ist("2026-12-02", "11:00");
  it("allows only a scheduled visit that has not started", () => {
    assert.equal(isChangeable(visit({ date: "2026-12-03" }), now), true);
    assert.equal(isChangeable(visit({ date: "2026-12-02", startTime: "11:01:00" }), now), true);
    assert.equal(isChangeable(visit({ date: "2026-12-02", startTime: "11:00:00" }), now), false);
    assert.equal(isChangeable(visit({ date: "2026-12-01" }), now), false);
    for (const status of ["cancelled", "completed", "no_show", "rescheduled"] as const) {
      assert.equal(isChangeable(visit({ status }), now), false, status);
    }
  });

  it("uses India time, not UTC", () => {
    // 19:00 UTC on the 2nd is 00:30 on the 3rd in India: a visit at 00:15 on the 3rd has started.
    assert.equal(isChangeable(visit({ date: "2026-12-03", startTime: "00:15:00" }), new Date("2026-12-02T19:00:00Z")), false);
  });

  it("drops today's started visits from Upcoming", () => {
    const list = [visit({ id: "started", date: "2026-12-02", startTime: "09:00:00" }), visit({ id: "later" })];
    assert.deepEqual(upcomingOnly(list, now).map((v) => v.id), ["later"]);
  });
});

describe("My Visits queries", () => {
  it("builds the tab queries", () => {
    assert.deepEqual(visitQuery("upcoming", "2026-12-02", 1), {
      status: "scheduled",
      from: "2026-12-02",
      order: "asc",
      page: 1,
      pageSize: 20,
    });
    assert.deepEqual(visitQuery("past", "2026-12-02", 2), { to: "2026-12-02", order: "desc", page: 2, pageSize: 20 });
  });
});

describe("doctor filters", () => {
  const list = [
    doctor({ id: "1", fullName: "Dr Meera Rao", specialization: "Cardiology" }),
    doctor({ id: "2", fullName: "Dr Arjun Das", specialization: "Dermatology" }),
    doctor({ id: "3", fullName: "Dr Off Duty", specialization: "Cardiology", isActive: false }),
  ];
  it("matches name or speciality, and the chip, active doctors only", () => {
    assert.deepEqual(filterDoctors(list, "cardio", null).map((d) => d.id), ["1"]);
    assert.deepEqual(filterDoctors(list, "arjun", null).map((d) => d.id), ["2"]);
    assert.deepEqual(filterDoctors(list, "", "Dermatology").map((d) => d.id), ["2"]);
    assert.deepEqual(specializations(list), ["Cardiology", "Dermatology"]);
  });
});
