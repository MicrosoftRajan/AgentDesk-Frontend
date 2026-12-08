/// <reference types="node" />
/* Doctor patient management (plan 38d). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import type { AppointmentStatus } from "../src/features/staff/api/types.ts";
import { seedDoctorDemo } from "../src/features/staff/demo/doctor-seed.ts";
import {
  buildDirectory,
  careSince,
  formatFullDate,
  searchDirectory,
  splitVisits,
  toDoctorPatient,
} from "../src/features/staff/lib/doctor-patients.ts";

/* Friday 2026-12-04, 10:40 in Asia/Kolkata. */
const NOW = new Date("2026-12-04T05:10:00Z");
const A = { id: "aaaaaaaa-0000-4000-8000-000000000001", fullName: "Aarav Mehta" };
const B = { id: "aaaaaaaa-0000-4000-8000-000000000002", fullName: "priya singh" };
const C = { id: "aaaaaaaa-0000-4000-8000-000000000003", fullName: "Rahul Verma" };

let n = 0;
const row = (patient: { id: string; fullName: string } | undefined, date: string, startTime: string, status: AppointmentStatus = "scheduled") => ({
  id: `v${++n}`,
  date,
  startTime,
  status,
  patient,
});

describe("doctor patient directory (38d)", () => {
  it("uses the server's care window: one year back, clamped like addYears", () => {
    assert.equal(careSince("2026-12-04"), "2025-12-04");
    assert.equal(careSince("2028-02-29"), "2027-02-28");
  });

  it("one entry per patient, sorted by name, with next and last visit and a visit count", () => {
    const rows = [
      row(A, "2026-11-01", "10:00:00", "completed"),
      row(A, "2026-12-04", "12:00:00"),
      row(A, "2026-12-10", "09:00:00"),
      row(B, "2026-12-04", "09:00:00", "completed"),
      row(B, "2026-12-04", "10:30:00"), // started (10:40 now): counts as last, not next
    ];
    const dir = buildDirectory(rows, "2025-12-04", NOW);
    assert.deepEqual(dir.map((e) => e.fullName), ["Aarav Mehta", "priya singh"]);
    const a = dir[0]!;
    assert.equal(a.visits, 3);
    assert.deepEqual([a.next?.date, a.next?.startTime], ["2026-12-04", "12:00:00"]);
    assert.deepEqual([a.last?.date, a.last?.status], ["2026-11-01", "completed"]);
    const b = dir[1]!;
    assert.equal(b.next, null);
    assert.equal(b.last?.startTime, "10:30:00");
  });

  it("matches who the server lets a doctor open: cancelled or moved visits alone, or older than a year, don't count", () => {
    const rows = [
      row(C, "2026-12-08", "10:00:00", "cancelled"),
      row(C, "2026-11-20", "10:00:00", "rescheduled"),
      row(B, "2025-12-03", "10:00:00", "completed"), // one day before the window
      row(A, "2025-12-04", "10:00:00", "no_show"), // first day of the window
      row(undefined, "2026-12-04", "12:00:00"),
    ];
    const dir = buildDirectory(rows, "2025-12-04", NOW);
    assert.deepEqual(dir.map((e) => e.id), [A.id]);
  });

  it("searches names on the device, ignoring case and extra spaces", () => {
    const dir = buildDirectory([row(A, "2026-12-10", "09:00:00"), row(B, "2026-12-10", "10:00:00"), row(C, "2026-12-10", "11:00:00")], "2025-12-04", NOW);
    assert.deepEqual(searchDirectory(dir, "  PRIYA   ").map((e) => e.id), [B.id]);
    assert.deepEqual(searchDirectory(dir, "a").map((e) => e.id), [A.id, B.id, C.id]);
    assert.equal(searchDirectory(dir, "").length, 3);
    assert.equal(searchDirectory(dir, "zzz").length, 0);
  });
});

describe("doctor patient record (38d)", () => {
  it("keeps only name, phone, date of birth and gender; medical notes and everything else are dropped", () => {
    const p = toDoctorPatient({
      id: A.id,
      fullName: "Aarav Mehta",
      phone: "+919000000000",
      dateOfBirth: "1990-03-14",
      gender: "male",
      email: "x@example.com",
      address: "Somewhere",
      medicalNotes: "Allergic to penicillin",
      hasLogin: true,
    });
    assert.deepEqual(Object.keys(p).sort(), ["dateOfBirth", "fullName", "gender", "id", "phone"]);
    assert.ok(!JSON.stringify(p).includes("penicillin"));
    assert.equal(toDoctorPatient({ id: A.id, fullName: "X", dateOfBirth: "1990-01-01" }).phone, null);
    assert.equal(toDoctorPatient({ id: A.id, fullName: "X", dateOfBirth: "1990-01-01", gender: "unknown" }).gender, null);
  });

  it("splits visits into upcoming (soonest first) and previous (newest first) in clinic time", () => {
    const visits = [
      row(A, "2026-12-03", "10:00:00", "completed"),
      row(A, "2026-12-04", "10:30:00"), // started
      row(A, "2026-12-04", "12:00:00"),
      row(A, "2026-12-09", "09:00:00"),
      row(A, "2026-12-08", "09:00:00", "cancelled"),
    ];
    const { upcoming, previous } = splitVisits(visits, NOW);
    assert.deepEqual(upcoming.map((v) => v.date + " " + v.startTime), ["2026-12-04 12:00:00", "2026-12-09 09:00:00"]);
    assert.deepEqual(previous.map((v) => v.date + " " + v.startTime), ["2026-12-08 09:00:00", "2026-12-04 10:30:00", "2026-12-03 10:00:00"]);
  });

  it("formats a date of birth with the year", () => {
    assert.equal(formatFullDate("1990-03-14"), "14 Mar 1990");
  });

  it("sample patients have no phone numbers and are searchable", () => {
    const s = seedDoctorDemo(NOW);
    assert.ok(s.patients.every((p) => !("phone" in p)));
    assert.deepEqual(searchDirectory(s.patients, "sharma").map((p) => p.fullName), ["Sneha Sharma (Sample)"]);
  });
});

describe("doctor patient screens: data boundaries (38d)", () => {
  const dir = "../src/features/staff/components/doctor/patients/";
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

  it("real screens show no medical notes, make no write calls, import no sample data", () => {
    for (const f of [`${dir}DoctorPatientScreen.tsx`, "../src/features/staff/hooks/useDoctorPatients.ts"]) {
      const text = read(f);
      assert.ok(!/medicalNotes|method:\s*"(POST|PATCH)"|updatePatient/.test(text), f);
      assert.ok(!/demo\/(seed|doctor-seed|store)|fixtures/.test(text), f);
    }
    const api = read("../src/features/staff/api/doctor.ts");
    assert.ok(!/\/api\/v1\/patients\$\{query/.test(api), "no GET /patients search (front desk only)");
  });

  it("sample screens and sections sit behind the literal demo guard", () => {
    const guard = '__DEV__ && process.env.EXPO_PUBLIC_DEMO_DATA === "1"';
    for (const f of ["SamplePatientScreen.tsx", "DoctorPatientsScreen.tsx"]) assert.ok(read(`${dir}${f}`).includes(guard), f);
  });
});
