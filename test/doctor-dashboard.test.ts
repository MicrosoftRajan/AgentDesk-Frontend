/// <reference types="node" />
/* Doctor overview (plan 38b). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import type { AppointmentStatus } from "../src/features/staff/api/types.ts";
import { clinicDay, isFutureScheduled, nextAppointment, pendingCount } from "../src/features/staff/lib/dashboard.ts";
import { completedToday } from "../src/features/staff/lib/doctor-dashboard.ts";

const DOC = "11111111-1111-4111-8111-111111111111";

type Row = { id: string; date: string; startTime: string; status: AppointmentStatus; doctor: { id: string } };
const row = (id: string, date: string, startTime: string, status: AppointmentStatus = "scheduled", doctor = DOC): Row => ({
  id,
  date,
  startTime,
  status,
  doctor: { id: doctor },
});

describe("doctor overview: own profile comes from /doctors/me", () => {
  const text = readFileSync(new URL("../src/features/staff/api/doctor.ts", import.meta.url), "utf8");
  it("calls /doctors/me with no ID, and no longer derives the ID from appointments", () => {
    assert.ok(text.includes('"/api/v1/doctors/me"'));
    const fn = text.slice(text.indexOf("export async function getOwnDoctor"), text.indexOf("/* ---- Patients"));
    assert.ok(fn.length > 0);
    assert.ok(!/appointments|doctors\/\$\{|getStaffDoctor/.test(fn.replace(/\/\*[\s\S]*?\*\//g, "")));
  });
  it("maps only DOCTOR_PROFILE_NOT_FOUND to 'no profile'; other errors still reach the section's error state", () => {
    assert.ok(text.includes('error.code === "DOCTOR_PROFILE_NOT_FOUND"'));
    assert.ok(text.includes("throw error"));
  });
});

describe("doctor overview: counts", () => {
  it("counts completed today only from a complete list", () => {
    const rows = [row("a", "2026-12-04", "09:00:00", "completed"), row("b", "2026-12-04", "10:00:00"), row("c", "2026-12-04", "11:00:00", "completed")];
    assert.equal(completedToday({ rows, complete: true }), 2);
    assert.equal(completedToday({ rows, complete: false }), null);
  });

  it("Upcoming = scheduled, not started, in India time, plus the server's count from tomorrow", () => {
    // 2026-12-04 04:45 UTC = 10:15 IST.
    const now = new Date("2026-12-04T04:45:00Z");
    assert.equal(clinicDay(now).today, "2026-12-04");
    const rows = [
      row("done", "2026-12-04", "09:00:00", "completed"),
      row("started", "2026-12-04", "10:00:00"),
      row("later", "2026-12-04", "10:30:00"),
      row("cancelled", "2026-12-04", "12:00:00", "cancelled"),
    ];
    assert.equal(pendingCount({ rows, complete: true }, 3, now), 1 + 3);
    assert.equal(pendingCount({ rows, complete: false }, 3, now), null);
    assert.equal(nextAppointment(rows, [], now)?.id, "later");
  });

  it("uses the clinic date, not the device or UTC date, around midnight", () => {
    // 2026-12-04 18:40 UTC = 2026-12-05 00:10 IST: the 4 Dec visits are in the past.
    const now = new Date("2026-12-04T18:40:00Z");
    assert.equal(clinicDay(now).today, "2026-12-05");
    assert.equal(isFutureScheduled(row("x", "2026-12-04", "23:30:00"), now), false);
    assert.equal(isFutureScheduled(row("y", "2026-12-05", "09:00:00"), now), true);
  });
});

describe("doctor overview: data boundaries", () => {
  const files = [
    "src/features/staff/api/doctor.ts",
    "src/features/staff/hooks/useDoctorDashboard.ts",
    "src/features/staff/components/doctor/DoctorOverviewScreen.tsx",
  ];

  it("real-API files import no fixtures or demo data", () => {
    for (const file of files) {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      const imports = text.match(/from\s+"[^"]+"/g) ?? [];
      for (const spec of imports) assert.ok(!/fixtures|\/demo\b|seed/.test(spec), `${file} imports sample data: ${spec}`);
    }
  });

  it("never shows a phone number or medical notes", () => {
    for (const file of files) {
      const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
      assert.ok(!/\.phone\b|medicalNotes/.test(text), file);
    }
  });
});
