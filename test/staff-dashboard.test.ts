/// <reference types="node" />
/* Admin and Receptionist shell and dashboards (plan 34). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { AppointmentStatus } from "../src/features/staff/api/types.ts";
import {
  bookingsPerDoctor,
  clinicDay,
  isFutureScheduled,
  nextAppointment,
  nextUpcoming,
  pendingCount,
  statusCounts,
} from "../src/features/staff/lib/dashboard.ts";
import { createSectionRunner, type Outcome } from "../src/features/staff/lib/section-runner.ts";
import { activeStaffItem, navFor, staffNav, staffPageTitle } from "../src/features/staff/nav.ts";
import { USER_ROLES, WORKSPACE_FOR_ROLE, isAllowed } from "../src/shared/auth/roles.ts";

/* An instant given as India wall-clock time. */
const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

type Row = { id: string; date: string; startTime: string; status: AppointmentStatus; doctor: { id: string } };
const row = (id: string, date: string, startTime: string, status: AppointmentStatus = "scheduled", doctor = "d1"): Row => ({
  id,
  date,
  startTime,
  status,
  doctor: { id: doctor },
});

describe("staff navigation", () => {
  it("lists only built screens, and the receptionist never gets an admin-only item", () => {
    for (const item of navFor("receptionist")) assert.notEqual((item as { adminOnly?: boolean }).adminOnly, true);
    assert.deepEqual(
      staffNav.admin.map((i) => i.href),
      ["/staff/admin", "/staff/admin/appointments", "/staff/admin/patients", "/staff/admin/doctors", "/staff/admin/staff", "/staff/admin/visit-changes"],
    );
    assert.deepEqual(
      staffNav.receptionist.map((i) => i.href),
      ["/staff/receptionist", "/staff/receptionist/appointments", "/staff/receptionist/patients", "/staff/receptionist/doctors"],
    );
  });

  it("never links one role into the other role's workspace", () => {
    for (const item of navFor("receptionist")) assert.ok(item.href.startsWith("/staff/receptionist"));
    for (const item of navFor("admin")) assert.ok(item.href.startsWith("/staff/admin"));
  });

  it("finds the active item and title, ignoring a trailing slash", () => {
    assert.equal(activeStaffItem("admin", "/staff/admin/")?.key, "dashboard");
    assert.equal(staffPageTitle("receptionist", "/staff/receptionist"), "Dashboard");
    assert.equal(activeStaffItem("admin", "/staff/admin/appointments/abc")?.key, "appointments");
    assert.equal(staffPageTitle("receptionist", "/staff/receptionist/appointments/new"), "Appointments");
  });

  it("each front-desk workspace admits exactly its own role", () => {
    const admitted = (role: "admin" | "receptionist") => USER_ROLES.filter((r) => isAllowed([role], r));
    assert.deepEqual(admitted("admin"), ["admin"]);
    assert.deepEqual(admitted("receptionist"), ["receptionist"]);
    assert.equal(isAllowed(["admin"], "staff"), false);
    assert.equal(isAllowed(["admin"], undefined), false);
    assert.equal(WORKSPACE_FOR_ROLE.admin, "/staff/admin");
    assert.equal(WORKSPACE_FOR_ROLE.receptionist, "/staff/receptionist");
  });
});

describe("clinic time (Asia/Kolkata)", () => {
  it("uses the clinic date, not UTC, around midnight", () => {
    // 19:00 UTC on 3 Dec is 00:30 on 4 Dec in India.
    const d = clinicDay(new Date("2026-12-03T19:00:00Z"));
    assert.deepEqual(d, { today: "2026-12-04", tomorrow: "2026-12-05", time: "00:30" });
  });

  it("a visit is future-scheduled only if it is scheduled and has not started", () => {
    const now = ist("2026-12-03", "10:30");
    assert.equal(isFutureScheduled(row("a", "2026-12-03", "10:45:00"), now), true);
    assert.equal(isFutureScheduled(row("b", "2026-12-03", "10:30:00"), now), false, "starts now");
    assert.equal(isFutureScheduled(row("c", "2026-12-03", "09:00:00"), now), false, "already started");
    assert.equal(isFutureScheduled(row("d", "2026-12-04", "08:00"), now), true);
    assert.equal(isFutureScheduled(row("e", "2026-12-03", "11:00", "completed"), now), false);
  });
});

describe("pending count", () => {
  const now = ist("2026-12-03", "12:00");
  const rows = [
    row("1", "2026-12-03", "09:00"), // started, still "scheduled"
    row("2", "2026-12-03", "12:30"),
    row("3", "2026-12-03", "15:00"),
    row("4", "2026-12-03", "16:00", "cancelled"),
  ];

  it("adds the rest of today to the server's count from tomorrow", () => {
    assert.equal(pendingCount({ rows, complete: true }, 7, now), 9);
  });

  it("refuses to count from an incomplete day", () => {
    assert.equal(pendingCount({ rows, complete: false }, 7, now), null);
  });
});

describe("status counts and bookings per doctor", () => {
  const rows = [
    row("1", "2026-12-03", "09:00", "completed", "d1"),
    row("2", "2026-12-03", "10:00", "scheduled", "d1"),
    row("3", "2026-12-03", "11:00", "cancelled", "d2"),
    row("4", "2026-12-03", "12:00", "no_show", "d2"),
    row("5", "2026-12-03", "13:00", "rescheduled", "d2"),
  ];

  it("counts every real status, and only from a complete list", () => {
    assert.deepEqual(statusCounts(rows, true), [
      { status: "scheduled", count: 1 },
      { status: "in_consultation", count: 0 }, // plan 39a
      { status: "completed", count: 1 },
      { status: "no_show", count: 1 },
      { status: "cancelled", count: 1 },
      { status: "rescheduled", count: 1 },
    ]);
    assert.equal(statusCounts(rows, false), null);
  });

  it("counts visits that hold a doctor's time (not cancelled or moved)", () => {
    const counts = bookingsPerDoctor(rows, true)!;
    assert.equal(counts.get("d1"), 2);
    assert.equal(counts.get("d2"), 1);
    assert.equal(bookingsPerDoctor(rows, false), null);
  });
});

describe("next upcoming", () => {
  it("takes the rest of today, then later days, up to the limit", () => {
    const now = ist("2026-12-03", "12:00");
    const today = [row("a", "2026-12-03", "09:00"), row("b", "2026-12-03", "13:00"), row("c", "2026-12-03", "14:00", "cancelled")];
    const later = [row("d", "2026-12-04", "09:00"), row("e", "2026-12-05", "09:00")];
    assert.deepEqual(
      nextUpcoming(today, later, now, 2).map((r) => r.id),
      ["b", "d"],
    );
  });
});

describe("next upcoming appointment (exactly one)", () => {
  const now = ist("2026-12-03", "12:00");

  it("picks the soonest visit later today that has not started, skipping past and non-scheduled ones", () => {
    const today = [
      row("past", "2026-12-03", "11:30"),
      row("now", "2026-12-03", "12:00"),
      row("gone", "2026-12-03", "12:15", "cancelled"),
      row("next", "2026-12-03", "12:30"),
      row("after", "2026-12-03", "13:00"),
    ];
    assert.equal(nextAppointment(today, [row("tmrw", "2026-12-04", "09:00")], now)?.id, "next");
  });

  it("falls back to the soonest later day when nothing is left today", () => {
    const today = [row("past", "2026-12-03", "09:00"), row("done", "2026-12-03", "14:00", "completed")];
    assert.equal(nextAppointment(today, [row("tmrw", "2026-12-04", "09:00"), row("later", "2026-12-05", "09:00")], now)?.id, "tmrw");
  });

  it("judges 'not started' in clinic time, not UTC", () => {
    // 06:20 UTC is 11:50 in India, so a 12:00 visit is still ahead.
    const utcNow = new Date("2026-12-03T06:20:00Z");
    assert.equal(nextAppointment([row("noon", "2026-12-03", "12:00:00")], [], utcNow)?.id, "noon");
  });

  it("returns null when there is no upcoming visit (empty state)", () => {
    assert.equal(nextAppointment([], [], now), null);
    assert.equal(nextAppointment([row("past", "2026-12-03", "08:00"), row("x", "2026-12-03", "15:00", "no_show")], [], now), null);
  });
});

/* A loader whose requests the test resolves by hand. */
function controlled() {
  const pending: { resolve: (v: unknown) => void; reject: (e: unknown) => void }[] = [];
  let calls = 0;
  const loader = () =>
    new Promise((resolve, reject) => {
      calls++;
      pending.push({ resolve, reject });
    });
  return { loader, pending, calls: () => calls };
}

const tick = () => new Promise((r) => setImmediate(r));

describe("section runner", () => {
  it("starts every section together and one failure does not stop another", async () => {
    const a = controlled();
    const b = controlled();
    const settled: Record<string, Outcome> = {};
    const runner = createSectionRunner(
      { a: a.loader, b: b.loader },
      { onStart: () => {}, onSettle: (key, outcome) => (settled[key] = outcome) },
    );
    const done = runner.load(["a", "b"], false);
    assert.equal(a.calls(), 1);
    assert.equal(b.calls(), 1, "both requests are sent before either answers");
    a.pending[0]!.reject(new Error("boom"));
    b.pending[0]!.resolve(42);
    await done;
    assert.equal(settled.a!.ok, false);
    assert.deepEqual(settled.b, { ok: true, data: 42 });
  });

  it("never has two requests in flight: a burst of live refreshes becomes one follow-up", async () => {
    const a = controlled();
    const runner = createSectionRunner({ a: a.loader }, { onStart: () => {}, onSettle: () => {} });
    void runner.load(["a"], false);
    void runner.load(["a"], true);
    void runner.load(["a"], true);
    void runner.load(["a"], true);
    assert.equal(a.calls(), 1);
    a.pending[0]!.resolve(1);
    await tick();
    assert.equal(a.calls(), 2, "exactly one queued refresh");
    a.pending[1]!.resolve(2);
    await tick();
    assert.equal(a.calls(), 2);
    assert.equal(runner.isLoading("a"), false);
  });

  it("drops a Retry for a section that is already loading", () => {
    const a = controlled();
    const runner = createSectionRunner({ a: a.loader }, { onStart: () => {}, onSettle: () => {} });
    void runner.load(["a"], false);
    void runner.load(["a"], false);
    assert.equal(a.calls(), 1);
  });

  it("after stop(), results are ignored and queued refreshes are dropped", async () => {
    const a = controlled();
    let settles = 0;
    const runner = createSectionRunner({ a: a.loader }, { onStart: () => {}, onSettle: () => settles++ });
    void runner.load(["a"], false);
    void runner.load(["a"], true);
    runner.stop();
    a.pending[0]!.resolve(1);
    await tick();
    assert.equal(settles, 0);
    assert.equal(a.calls(), 1);
  });
});
