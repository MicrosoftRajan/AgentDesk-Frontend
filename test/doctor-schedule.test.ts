/// <reference types="node" />
/* Doctor schedule management (plan 38e). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { seedDoctorDemo } from "../src/features/staff/demo/doctor-seed.ts";
import { SAMPLE_SELF_DOCTOR_ID as DOC } from "../src/features/staff/demo/ids.ts";
import { sampleSlots } from "../src/features/staff/demo/rules.ts";
import {
  addDayOff,
  addHours,
  currentDaysOff,
  removeDayOff,
  removeHours,
  updateHours,
  visitsNeedingAttention,
} from "../src/features/staff/demo/schedule-rules.ts";
import { seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { createStaffDemoStore } from "../src/features/staff/demo/store.ts";
import type { StaffDemoState } from "../src/features/staff/demo/types.ts";

/* Friday 2026-12-04, 10:40 in Asia/Kolkata. Sat 5, Mon 7, Tue 8 are the next working days. */
const NOW = new Date("2026-12-04T05:10:00Z");
const seed = () => seedDoctorDemo(NOW);
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  assert.ok(r.ok, JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};
const blocksOn = (s: StaffDemoState, weekday: number) => (s.hours[DOC] ?? []).filter((b) => b.weekday === weekday);

describe("sample weekly hours (38e)", () => {
  it("adds a block, keeps blocks sorted, and the new hours create free times", () => {
    const s = seed();
    assert.equal(sampleSlots(s, DOC, "2026-12-06", NOW).length, 0, "Sunday is closed in the seed");
    const r = ok(addHours(s, DOC, { weekday: 0, start: "10:00", end: "11:00" }));
    assert.deepEqual(blocksOn(r.state, 0), [{ weekday: 0, start: "10:00", end: "11:00" }]);
    assert.deepEqual(sampleSlots(r.state, DOC, "2026-12-06", NOW).map((x) => x.startTime), ["10:00", "10:15", "10:30", "10:45"]);
    assert.equal(blocksOn(s, 0).length, 0, "input state unchanged");
  });

  it("refuses overlaps, a block shorter than one slot, bad times and a bad weekday", () => {
    const s = seed();
    const overlap = addHours(s, DOC, { weekday: 1, start: "12:30", end: "14:00" });
    assert.ok(!overlap.ok && /overlaps 09:00–13:00/.test(overlap.message));
    assert.ok(!addHours(s, DOC, { weekday: 1, start: "13:00", end: "13:10" }).ok);
    assert.ok(!addHours(s, DOC, { weekday: 1, start: "14:00", end: "13:30" }).ok);
    assert.ok(!addHours(s, DOC, { weekday: 1, start: "9:00", end: "10:00" }).ok);
    assert.ok(!addHours(s, DOC, { weekday: 7, start: "13:00", end: "14:00" }).ok);
    assert.ok(addHours(s, DOC, { weekday: 1, start: "13:00", end: "14:00" }).ok, "touching blocks are fine");
  });

  it("edits and removes a block; editing may keep its own time range", () => {
    const s = seed();
    const from = { weekday: 6, start: "15:00", end: "18:00" };
    const edited = ok(updateHours(s, DOC, from, { weekday: 6, start: "14:00", end: "18:00" }));
    assert.deepEqual(blocksOn(edited.state, 6).map((b) => b.start), ["09:00", "14:00"]);
    assert.ok(updateHours(s, DOC, from, from).ok);
    const removed = ok(removeHours(edited.state, DOC, { weekday: 6, start: "14:00", end: "18:00" }));
    assert.deepEqual(blocksOn(removed.state, 6).map((b) => b.start), ["09:00"]);
    assert.ok(!removeHours(removed.state, DOC, from).ok, "already gone");
  });
});

describe("sample days off (38e)", () => {
  it("the seed has one upcoming leave with a reason and no visits on it", () => {
    const s = seed();
    const offs = currentDaysOff(s, DOC, NOW);
    assert.deepEqual(offs.map((o) => [o.startDate, o.endDate, o.reason]), [["2026-12-14", "2026-12-15", "Medical conference"]]);
    assert.ok(!s.visits.some((v) => v.date >= "2026-12-14" && v.date <= "2026-12-15"));
    assert.equal(sampleSlots(s, DOC, "2026-12-14", NOW).length, 0);
  });

  it("adds a day off (reason required, trimmed); its days lose their free times", () => {
    const s = seed();
    assert.ok(sampleSlots(s, DOC, "2026-12-09", NOW).length > 0);
    const r = ok(addDayOff(s, DOC, { startDate: "2026-12-09", endDate: "2026-12-10", reason: "  Family event  " }, NOW));
    assert.equal(r.dayOff.reason, "Family event");
    assert.equal(sampleSlots(r.state, DOC, "2026-12-09", NOW).length, 0);
    assert.equal(sampleSlots(r.state, DOC, "2026-12-10", NOW).length, 0);
    assert.ok(sampleSlots(r.state, DOC, "2026-12-11", NOW).length > 0);
    const removed = ok(removeDayOff(r.state, DOC, r.dayOff.id));
    assert.ok(sampleSlots(removed.state, DOC, "2026-12-09", NOW).length > 0);
  });

  it("refuses no reason, a reversed or past range, an overlap, and anything too long", () => {
    const s = seed();
    const add = (startDate: string, endDate: string, reason = "Leave") => addDayOff(s, DOC, { startDate, endDate, reason }, NOW);
    assert.ok(!add("2026-12-09", "2026-12-09", "   ").ok);
    assert.ok(!add("2026-12-10", "2026-12-09").ok);
    assert.ok(!add("2026-12-03", "2026-12-05").ok);
    assert.ok(!add("2026-12-15", "2026-12-20").ok, "overlaps the seeded leave");
    assert.ok(!add("2026-12-20", "2027-12-31").ok, "longer than 366 days");
    assert.ok(!add("2026-12-20", "2026-12-20", "x".repeat(201)).ok);
    assert.ok(add("2026-12-04", "2026-12-04").ok, "today is allowed");
  });

  it("never moves visits; lists scheduled visits that now fall on a day off or outside the hours", () => {
    const s = seed();
    assert.deepEqual(visitsNeedingAttention(s, DOC, NOW), []);
    const off = ok(addDayOff(s, DOC, { startDate: "2026-12-05", endDate: "2026-12-05", reason: "Leave" }, NOW));
    assert.deepEqual(
      visitsNeedingAttention(off.state, DOC, NOW).map((v) => v.startTime),
      ["09:00", "10:15"],
    );
    assert.equal(off.state.visits.length, s.visits.length);
    assert.ok(off.state.visits.filter((v) => v.date === "2026-12-05").every((v) => s.visits.find((x) => x.id === v.id)!.status === v.status));
    const noMorning = ok(removeHours(s, DOC, { weekday: 2, start: "09:00", end: "13:00" }));
    // 38f seed: the approved AI reschedule moved a sample visit to Tue 8 Dec 09:30, inside the removed block.
    assert.deepEqual(visitsNeedingAttention(noMorning.state, DOC, NOW).map((v) => [v.date, v.startTime]), [["2026-12-08", "09:30"]]);
  });

  it("the store applies schedule edits and notifies; the front-desk store has no days off and unchanged slots", () => {
    const store = createStaffDemoStore({ now: () => NOW, seed: seedDoctorDemo });
    let calls = 0;
    store.subscribe(() => calls++);
    assert.ok(store.addHours(DOC, { weekday: 0, start: "10:00", end: "11:00" }).ok);
    assert.ok(store.addDayOff(DOC, { startDate: "2026-12-21", endDate: "2026-12-21", reason: "Leave" }).ok);
    assert.equal(calls, 2);
    assert.ok(!store.addHours(DOC, { weekday: 0, start: "10:30", end: "11:30" }).ok);
    assert.equal(calls, 2);

    const desk = seedStaffDemo(NOW);
    assert.equal(desk.daysOff, undefined);
    assert.ok(sampleSlots(desk, "sdoc-1", "2026-12-07", NOW).length > 0);
  });
});

describe("doctor schedule screens (38e)", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  it("real schedule makes no write calls and imports no sample data", () => {
    for (const f of ["../src/features/staff/components/doctor/schedule/DoctorScheduleScreen.tsx", "../src/features/staff/hooks/useDoctorSchedule.ts"]) {
      const text = read(f);
      assert.ok(!/method:\s*"(POST|PATCH|PUT|DELETE)"|updateDoctor/.test(text), f);
      assert.ok(!/demo\/(seed|doctor-seed|store|schedule-rules)|fixtures/.test(text), f);
    }
    const api = read("../src/features/staff/api/doctor.ts");
    assert.ok(!/method:/.test(api), "the doctor API module has no write calls");
  });
  it("the sample editor sits behind the literal demo guard", () => {
    const text = read("../src/features/staff/components/doctor/schedule/SampleScheduleSection.tsx");
    assert.ok(text.includes('__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"'));
  });
});
