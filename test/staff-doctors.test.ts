/// <reference types="node" />
/* Staff doctor screens (plan 35d). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  doctorChanges,
  formFromDoctor,
  mapDoctorServerErrors,
  specializationOptions,
  validateDoctorForm,
  weekRows,
} from "../src/features/staff/lib/doctors.ts";

const doctor = {
  specialization: "General Medicine",
  qualification: "MBBS",
  experienceYears: 8,
  consultationFee: 500,
  isActive: true,
};

describe("weekly hours", () => {
  it("lists all seven days Monday first, sorts blocks, and marks days with no hours", () => {
    const rows = weekRows([
      { dayOfWeek: 1, blocks: [{ startTime: "15:00:00", endTime: "18:00:00", slotDurationMinutes: 15 }] },
      { dayOfWeek: 1, blocks: [{ startTime: "09:00:00", endTime: "13:00:00", slotDurationMinutes: 15 }] },
      { dayOfWeek: 6, blocks: [{ startTime: "10:00:00", endTime: "12:00:00", slotDurationMinutes: 20 }] },
    ]);
    assert.deepEqual(
      rows.map((r) => r.name),
      ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    );
    assert.deepEqual(
      rows[0]!.blocks.map((b) => b.startTime),
      ["09:00:00", "15:00:00"],
    );
    assert.equal(rows[1]!.blocks.length, 0);
    assert.equal(rows[6]!.dayOfWeek, 0);
  });
});

describe("doctor edit form (mirrors the server's rules)", () => {
  it("accepts the doctor as loaded and sends nothing when unchanged", () => {
    const f = formFromDoctor(doctor);
    assert.deepEqual(validateDoctorForm(f), {});
    assert.deepEqual(doctorChanges(doctor, f), {});
  });

  it("rejects empty text, bad years and bad fees", () => {
    const errors = validateDoctorForm({ specialization: " ", qualification: "", experienceYears: "81", consultationFee: "0", isActive: true });
    assert.deepEqual(Object.keys(errors).sort(), ["consultationFee", "experienceYears", "qualification", "specialization"]);
    for (const fee of ["-5", "12.345", "abc", "1e3", "100000000"]) {
      assert.ok(validateDoctorForm({ ...formFromDoctor(doctor), consultationFee: fee }).consultationFee, fee);
    }
    for (const fee of ["0.5", "750", "99999999.99"]) {
      assert.equal(validateDoctorForm({ ...formFromDoctor(doctor), consultationFee: fee }).consultationFee, undefined, fee);
    }
    assert.ok(validateDoctorForm({ ...formFromDoctor(doctor), experienceYears: "2.5" }).experienceYears);
  });

  it("sends only changed fields, trimmed and typed", () => {
    const f = { ...formFromDoctor(doctor), consultationFee: " 650.50 ", isActive: false, qualification: "MBBS " };
    assert.deepEqual(doctorChanges(doctor, f), { consultationFee: 650.5, isActive: false });
  });

  it("maps server validation details to fields", () => {
    assert.deepEqual(mapDoctorServerErrors([{ path: "body.consultationFee", message: "Use at most 2 decimal places" }, { path: "body.unknown" }]), {
      consultationFee: "Use at most 2 decimal places",
    });
  });
});

describe("specialization chips", () => {
  it("are distinct ignoring case and sorted", () => {
    assert.deepEqual(
      specializationOptions([
        { specialization: "Cardiology" },
        { specialization: "cardiology" },
        { specialization: "Dermatology" },
        { specialization: " " },
      ]),
      ["Cardiology", "Dermatology"],
    );
  });
});
