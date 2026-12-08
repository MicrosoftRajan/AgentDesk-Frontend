/// <reference types="node" />
/* Doctor visit status (plan 39a). Run with `npm test`. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { pastOnly, STATUS_LABEL, upcomingOnly } from "../src/features/appointments/lib/booking.ts";
import { STATUS_LABELS, STATUS_ORDER } from "../src/features/staff/lib/dashboard.ts";
import { CARE_STATUSES } from "../src/features/staff/lib/doctor-patients.ts";
import { visitActions, VISIT_ACTION_LABELS } from "../src/features/staff/lib/visit-status.ts";

/* Thursday 2026-11-26, 10:50 in Asia/Kolkata (05:20 UTC). */
const NOW = new Date("2026-11-26T05:20:00Z");
const v = (status: Parameters<typeof visitActions>[0]["status"], date = "2026-11-26", startTime = "10:30:00") => ({ status, date, startTime });

describe("visit actions mirror the server rules (39a)", () => {
  it("offers Start for today's scheduled visit, plus No-show once it has begun", () => {
    assert.deepEqual(visitActions(v("scheduled"), NOW), ["in_consultation", "no_show"]);
    assert.deepEqual(visitActions(v("scheduled", "2026-11-26", "10:50:00"), NOW), ["in_consultation", "no_show"]);
    assert.deepEqual(visitActions(v("scheduled", "2026-11-26", "12:00:00"), NOW), ["in_consultation"], "early start, no no-show yet");
  });

  it("offers Complete for a visit in consultation, today or earlier", () => {
    assert.deepEqual(visitActions(v("in_consultation"), NOW), ["completed"]);
    assert.deepEqual(visitActions(v("in_consultation", "2026-11-25"), NOW), ["completed"]);
  });

  it("offers nothing on other days or other statuses", () => {
    assert.deepEqual(visitActions(v("scheduled", "2026-11-27"), NOW), []);
    assert.deepEqual(visitActions(v("scheduled", "2026-11-25"), NOW), []);
    for (const s of ["completed", "cancelled", "no_show", "rescheduled"] as const) assert.deepEqual(visitActions(v(s), NOW), [], s);
  });

  it("uses India time at the UTC day boundary", () => {
    // 00:10 IST on the 27th is still the 26th in UTC.
    const lateNight = new Date("2026-11-26T18:40:00Z");
    assert.deepEqual(visitActions(v("scheduled", "2026-11-27", "00:05:00"), lateNight), ["in_consultation", "no_show"]);
    assert.deepEqual(visitActions(v("scheduled", "2026-11-26"), lateNight), []);
  });

  it("labels the buttons plainly", () => {
    assert.deepEqual(Object.values(VISIT_ACTION_LABELS), ["Start consultation", "Mark completed", "Mark as no-show"]);
  });
});

describe("in_consultation everywhere a status is shown (39a)", () => {
  it("has staff and patient labels, a filter position, and counts as care", () => {
    assert.equal(STATUS_LABELS.in_consultation, "In consultation");
    assert.equal(STATUS_LABEL.in_consultation, "With the doctor");
    assert.equal(STATUS_ORDER[1], "in_consultation");
    assert.ok(CARE_STATUSES.includes("in_consultation"));
  });

  it("the patient's Past tab now includes today's started visits, never upcoming ones", () => {
    const base = { reason: null, rescheduledFrom: null, doctor: { id: "d", fullName: "Dr", specialization: "GP" }, endTime: "11:00:00" };
    const list = [
      { ...base, id: "with-doctor", date: "2026-11-26", startTime: "10:30:00", status: "in_consultation" as const },
      { ...base, id: "done", date: "2026-11-26", startTime: "09:00:00", status: "completed" as const },
      { ...base, id: "later", date: "2026-11-26", startTime: "12:00:00", status: "scheduled" as const },
      { ...base, id: "yesterday", date: "2026-11-25", startTime: "09:00:00", status: "completed" as const },
    ];
    assert.deepEqual(pastOnly(list, NOW).map((a) => a.id), ["with-doctor", "done", "yesterday"]);
    assert.deepEqual(upcomingOnly(list, NOW).map((a) => a.id), ["later"]);
  });
});

describe("the doctor's only write (39a)", () => {
  const screen = readFileSync("src/features/staff/components/doctor/appointments/DoctorAppointmentScreen.tsx", "utf8");
  const api = readFileSync("src/features/staff/api/visit-status.ts", "utf8");

  it("is PATCH /appointments/:id/status with just the status", () => {
    assert.match(api, /\/api\/v1\/appointments\/\$\{encodeURIComponent\(id\)\}\/status/);
    assert.match(api, /method: "PATCH"/);
    assert.match(api, /body: \{ status \}/);
  });

  it("the doctor screen offers no cancel, reschedule or booking, and asks before Complete and No-show", () => {
    assert.match(screen, /setVisitStatus/);
    assert.ok(!/cancelStaff|rescheduleStaff|bookForPatient/.test(screen));
    assert.match(screen, /Mark this visit completed\?/);
    assert.match(screen, /Mark as no-show\?/);
  });
});
