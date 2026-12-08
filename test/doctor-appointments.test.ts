/// <reference types="node" />
/* Doctor appointment management (plan 38c). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { seedDoctorDemo } from "../src/features/staff/demo/doctor-seed.ts";
import { SAMPLE_SELF_DOCTOR_ID } from "../src/features/staff/demo/ids.ts";
import { doctorCancelVisit, doctorRescheduleVisit } from "../src/features/staff/demo/rules.ts";
import { seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { createStaffDemoStore } from "../src/features/staff/demo/store.ts";
import { canChangeSample, doctorFilters, sampleVisitRows } from "../src/features/staff/lib/doctor-appointments.ts";

/* Friday 2026-12-04, 10:40 in Asia/Kolkata. Next working days: Sat 5, Mon 7, Tue 8. Previous: Thu 3. */
const NOW = new Date("2026-12-04T05:10:00Z");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const OTHER_DOCTOR = "d0c70000-0000-4000-8000-0000000000ff";
const seed = () => seedDoctorDemo(NOW);
const visitAt = (date: string, time: string) => seed().visits.find((v) => v.date === date && v.startTime === time)!;

describe("doctor sample data (38c)", () => {
  it("has the sample doctor, the six named patients, UUID ids and valid links", () => {
    const s = seed();
    assert.deepEqual(s.doctors.map((d) => [d.id, d.fullName, d.specialization]), [[SAMPLE_SELF_DOCTOR_ID, "Dr Arjun Sharma (Sample)", "General Physician"]]);
    assert.deepEqual(
      s.patients.map((p) => p.fullName),
      ["Aarav Mehta (Sample)", "Priya Singh (Sample)", "Rahul Verma (Sample)", "Ananya Gupta (Sample)", "Rohan Kapoor (Sample)", "Sneha Sharma (Sample)"],
    );
    for (const p of s.patients) assert.match(p.id, UUID);
    const patientIds = new Set(s.patients.map((p) => p.id));
    for (const v of s.visits) {
      assert.match(v.id, UUID);
      assert.equal(v.doctorId, SAMPLE_SELF_DOCTOR_ID);
      assert.ok(patientIds.has(v.patientId), v.id);
    }
    assert.equal(new Set(s.visits.map((v) => v.id)).size, s.visits.length);
  });

  it("contains no phone numbers anywhere (decision 4)", () => {
    const text = JSON.stringify(seed());
    assert.ok(!/phone/i.test(text));
    assert.ok(!/\+91|\b\d{10}\b/.test(text));
    const source = readFileSync(new URL("../src/features/staff/demo/doctor-seed.ts", import.meta.url), "utf8");
    assert.ok(!/\+91|\b[6-9]\d{9}\b/.test(source));
  });

  it("covers past, today, upcoming, completed, cancelled and no-show, and never marks an unfinished visit completed", () => {
    const s = seed();
    const statuses = new Set(s.visits.map((v) => v.status));
    for (const st of ["scheduled", "completed", "cancelled", "no_show"] as const) assert.ok(statuses.has(st), st);
    assert.ok(s.visits.some((v) => v.date === "2026-12-03"));
    assert.ok(s.visits.some((v) => v.date === "2026-12-04"));
    assert.ok(s.visits.some((v) => v.date > "2026-12-04"));
    // 10:40 IST: 09:30 ended (completed); 10:30 is in progress (still scheduled); 12:00 later (scheduled).
    assert.equal(visitAt("2026-12-04", "09:30").status, "completed");
    assert.equal(visitAt("2026-12-04", "10:30").status, "scheduled");
    assert.equal(visitAt("2026-12-04", "12:00").status, "scheduled");
    for (const v of s.visits) if (v.status === "completed") assert.ok(v.date < "2026-12-04" || v.endTime <= "10:40", v.id);
  });

  it("leaves the front-desk sample store unchanged (separate store)", () => {
    const desk = seedStaffDemo(NOW);
    assert.ok(!desk.doctors.some((d) => d.id === SAMPLE_SELF_DOCTOR_ID));
    assert.deepEqual(desk.doctors.map((d) => d.id), ["sdoc-1", "sdoc-2", "sdoc-3"]);
    assert.equal(desk.patients.length, 5);
    assert.ok(!desk.visits.some((v) => v.doctorId === SAMPLE_SELF_DOCTOR_ID));
  });
});

describe("doctor sample actions (38c)", () => {
  it("cancels only the doctor's own scheduled, not-started visit, and only in sample state", () => {
    const s = seed();
    const target = visitAt("2026-12-04", "12:00");
    const r = doctorCancelVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, NOW);
    assert.ok(r.ok);
    assert.equal(r.visit.status, "cancelled");
    assert.equal(s.visits.find((v) => v.id === target.id)!.status, "scheduled", "input state not changed");
    assert.equal(r.state.visits.length, s.visits.length);
  });

  it("refuses another doctor, a started visit, and a visit that isn't scheduled", () => {
    const s = seed();
    const later = visitAt("2026-12-04", "12:00");
    const other = doctorCancelVisit(s, later.id, OTHER_DOCTOR, NOW);
    assert.ok(!other.ok && other.code === "NOT_FOUND");
    const inProgress = doctorCancelVisit(s, visitAt("2026-12-04", "10:30").id, SAMPLE_SELF_DOCTOR_ID, NOW);
    assert.ok(!inProgress.ok && inProgress.code === "VISIT_NOT_CHANGEABLE");
    const cancelled = doctorCancelVisit(s, visitAt("2026-12-04", "11:15").id, SAMPLE_SELF_DOCTOR_ID, NOW);
    assert.ok(!cancelled.ok && cancelled.code === "VISIT_NOT_CHANGEABLE");
    const missing = doctorCancelVisit(s, "nope", SAMPLE_SELF_DOCTOR_ID, NOW);
    assert.ok(!missing.ok && missing.code === "NOT_FOUND");
  });

  it("reschedules to a free slot: new scheduled visit, old one marked rescheduled and linked", () => {
    const s = seed();
    const target = visitAt("2026-12-05", "09:00");
    const r = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-07", "11:30", NOW);
    assert.ok(r.ok);
    assert.equal(r.visit.status, "scheduled");
    assert.equal(r.visit.date, "2026-12-07");
    assert.equal(r.visit.startTime, "11:30");
    assert.equal(r.visit.endTime, "11:45");
    assert.equal(r.visit.rescheduledFrom, target.id);
    assert.equal(r.state.visits.find((v) => v.id === target.id)!.status, "rescheduled");
    assert.equal(r.state.visits.length, s.visits.length + 1);
  });

  it("refuses a taken slot (with alternatives), Sunday, the same time, past or bad input", () => {
    const s = seed();
    const target = visitAt("2026-12-05", "09:00");
    // 10:15 on Sat 5 is Sneha's visit.
    const taken = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-05", "10:15", NOW);
    assert.ok(!taken.ok && taken.code === "SLOT_NOT_AVAILABLE");
    assert.ok((taken.alternatives ?? []).length > 0);
    const sunday = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-06", "10:00", NOW);
    assert.ok(!sunday.ok && sunday.code === "SLOT_NOT_AVAILABLE");
    const same = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-05", "09:00", NOW);
    assert.ok(!same.ok && same.code === "SAME_TIME");
    const past = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-03", "10:00", NOW);
    assert.ok(!past.ok && past.code === "OUTSIDE_WINDOW");
    const bad = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-07", "25:00", NOW);
    assert.ok(!bad.ok && bad.code === "INVALID_INPUT");
    const soon = doctorRescheduleVisit(s, target.id, SAMPLE_SELF_DOCTOR_ID, "2026-12-04", "10:45", NOW);
    assert.ok(!soon.ok && soon.code === "SLOT_NOT_AVAILABLE", "today's slots within 15 minutes are hidden");
  });

  it("the store applies doctor actions and notifies subscribers", () => {
    const store = createStaffDemoStore({ now: () => NOW, seed: seedDoctorDemo });
    let calls = 0;
    store.subscribe(() => calls++);
    const id = store.getSnapshot().visits.find((v) => v.date === "2026-12-08")!.id;
    assert.ok(store.doctorCancel(id, SAMPLE_SELF_DOCTOR_ID).ok);
    assert.equal(store.getSnapshot().visits.find((v) => v.id === id)!.status, "cancelled");
    assert.equal(calls, 1);
    assert.ok(!store.doctorCancel(id, SAMPLE_SELF_DOCTOR_ID).ok, "a second cancel is refused");
    assert.equal(calls, 1);
  });
});

describe("doctor appointment helpers (38c)", () => {
  it("drops any doctor filter from the URL and keeps the rest", () => {
    const f = doctorFilters({ range: "past7", status: "completed", doctor: OTHER_DOCTOR, patient: "5a000000-0000-4000-8000-000000000001" });
    assert.equal(f.doctorId, null);
    assert.equal(f.range, "past7");
    assert.equal(f.status, "completed");
    assert.equal(f.patientId, "5a000000-0000-4000-8000-000000000001");
  });

  it("lists sample visits soonest first with patient names, and offers changes only when allowed", () => {
    const rows = sampleVisitRows(seed(), SAMPLE_SELF_DOCTOR_ID);
    const keys = rows.map((r) => r.visit.date + r.visit.startTime);
    assert.deepEqual(keys, [...keys].sort());
    assert.ok(rows.every((r) => r.patientName.endsWith("(Sample)")));
    assert.equal(canChangeSample(visitAt("2026-12-04", "12:00"), NOW), true);
    assert.equal(canChangeSample(visitAt("2026-12-04", "10:30"), NOW), false);
    assert.equal(canChangeSample(visitAt("2026-12-03", "10:00"), NOW), false);
  });

  it("real doctor screens make no write calls and import no sample data", () => {
    for (const file of ["DoctorAppointmentsScreen.tsx", "DoctorAppointmentScreen.tsx"]) {
      const text = readFileSync(new URL(`../src/features/staff/components/doctor/appointments/${file}`, import.meta.url), "utf8");
      assert.ok(!/cancelStaff|rescheduleStaff|bookForPatient|method:\s*"POST"/.test(text), file);
      assert.ok(!/demo\/(seed|doctor-seed|store)|fixtures/.test(text), file);
      assert.ok(!/\.phone\b|medicalNotes/.test(text), file);
    }
    const detail = readFileSync(new URL("../src/features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx", import.meta.url), "utf8");
    assert.ok(!/title="(Confirm|Cancel|Reschedule)/.test(detail), "no Confirm, Cancel or Reschedule on a real appointment");
  });

  it("every sample screen and section sits behind the literal demo guard", () => {
    const guard = '__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"';
    for (const file of ["SampleVisitScreen.tsx", "SampleVisitsBanner.tsx", "DoctorAppointmentsScreen.tsx"]) {
      const text = readFileSync(new URL(`../src/features/staff/components/doctor/appointments/${file}`, import.meta.url), "utf8");
      assert.ok(text.includes(guard), file);
    }
  });
});
