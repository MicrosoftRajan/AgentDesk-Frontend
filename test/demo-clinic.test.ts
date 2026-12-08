/// <reference types="node" />
/* Plan 33: the in-memory demo clinic (development demo mode only). Run with `npm test`. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEMO_DOCTORS, DEMO_SCHEDULES } from "../src/features/patients/fixtures/clinic.ts";
import { createDemoClinic, demoLeaveFor, seedVisits, type DemoClinic, type DemoLiveEvent } from "../src/features/patients/fixtures/demo-clinic.ts";
import { alternativesFor, computeDemoFreeSlots, weekdayOf, type DemoAvailabilityInput } from "../src/features/patients/fixtures/demo-slots.ts";

/* Stands in for shared/api/client.ts's ApiError (same fields), which Node's type-stripping runner
cannot load. The app passes the real ApiError to createDemoClinic. */
class ApiError extends Error {
  status: number;
  code: string;
  details: { path: string; message?: string }[];
  alternatives: { startTime: string; endTime: string }[];
  constructor(status: number, code: string, message: string, details: { path: string; message?: string }[] = [], alternatives: { startTime: string; endTime: string }[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.alternatives = alternatives;
  }
}

/* Wednesday 2 Dec 2026, 10:00 in India (04:30 UTC). */
const WED_10_IST = new Date("2026-12-02T04:30:00Z");
const TODAY = "2026-12-02";

type Verify = () => Promise<{ id: string } | null>;

function setup(opts: { now?: Date; verify?: Verify } = {}) {
  const events: DemoLiveEvent[] = [];
  let calls = 0;
  let verify: Verify = opts.verify ?? (async () => ({ id: "patient-a" }));
  const clinic = createDemoClinic({
    now: () => opts.now ?? WED_10_IST,
    verifyPatient: () => {
      calls++;
      return verify();
    },
    emit: (e) => events.push(e),
    makeError: (status, code, message, details, alternatives) => new ApiError(status, code, message, details, alternatives),
    delayMs: () => 0,
  });
  return {
    clinic,
    events,
    calls: () => calls,
    setVerify: (v: Verify) => {
      verify = v;
    },
  };
}

const unauthorized = () => new ApiError(401, "UNAUTHENTICATED", "Please sign in again");
const asPatient = (id: string): Verify => async () => ({ id });
const rejectsWith = async (p: Promise<unknown>, status: number, code: string) => {
  await assert.rejects(p, (e: unknown) => e instanceof ApiError && e.status === status && e.code === code);
};
const upcoming = (c: DemoClinic) => c.listMyAppointments({ status: "scheduled", from: TODAY, order: "asc", page: 1, pageSize: 50 });
const past = (c: DemoClinic) => c.listMyAppointments({ to: "2026-12-01", order: "desc", page: 1, pageSize: 50 });

/* ---- Slot rules: the backend's own availability cases, run against the port ---- */
describe("demo slots match the server's computeFreeSlots cases", () => {
  const base: DemoAvailabilityInput = {
    isActive: true,
    blocks: [{ startTime: "10:00:00", endTime: "12:00:00", slotDurationMinutes: 30 }],
    onDayOff: false,
    booked: [],
    date: "2026-11-25",
    today: "2026-11-24",
    nowMinutes: 10 * 60 + 50,
  };
  const starts = (input: Partial<DemoAvailabilityInput>) => computeDemoFreeSlots({ ...base, ...input }).map((s) => s.startTime);

  it("cuts weekly hours into slots that fit completely", () => {
    assert.deepEqual(starts({}), ["10:00", "10:30", "11:00", "11:30"]);
    assert.deepEqual(starts({ blocks: [{ startTime: "10:00", endTime: "11:10", slotDurationMinutes: 30 }] }), ["10:00", "10:30"]);
  });
  it("merges several blocks in order without duplicates", () => {
    const blocks = [
      { startTime: "16:00", endTime: "17:00", slotDurationMinutes: 30 },
      { startTime: "09:00", endTime: "10:00", slotDurationMinutes: 30 },
      { startTime: "09:00", endTime: "09:30", slotDurationMinutes: 30 },
    ];
    assert.deepEqual(starts({ blocks }), ["09:00", "09:30", "16:00", "16:30"]);
  });
  it("blocks booked slots, including bookings that only overlap part of a slot", () => {
    assert.deepEqual(starts({ booked: [{ startTime: "10:30:00", endTime: "11:00:00" }] }), ["10:00", "11:00", "11:30"]);
    assert.deepEqual(starts({ booked: [{ startTime: "10:15", endTime: "10:45" }] }), ["11:00", "11:30"]);
    assert.deepEqual(starts({ booked: [{ startTime: "11:00", endTime: "11:30" }] }), ["10:00", "10:30", "11:30"]);
  });
  it("returns nothing on a day off, for an inactive doctor, or for a past date", () => {
    assert.deepEqual(starts({ onDayOff: true }), []);
    assert.deepEqual(starts({ isActive: false }), []);
    assert.deepEqual(starts({ date: "2026-11-23" }), []);
  });
  it("on today, hides slots that start within the next 15 minutes (exact boundary hidden, 16 minutes shown)", () => {
    assert.deepEqual(starts({ date: "2026-11-24" }), ["11:30"]);
    assert.deepEqual(starts({ date: "2026-11-24", nowMinutes: 9 * 60 + 45 }), ["10:30", "11:00", "11:30"]);
    assert.deepEqual(starts({ date: "2026-11-24", nowMinutes: 9 * 60 + 44 }), ["10:00", "10:30", "11:00", "11:30"]);
    assert.deepEqual(starts({ date: "2026-11-24", nowMinutes: 9 * 60 + 46 }), ["10:30", "11:00", "11:30"]);
  });
  it("ignores blocks with a non-positive slot length instead of looping forever", () => {
    assert.deepEqual(starts({ blocks: [{ startTime: "10:00", endTime: "12:00", slotDurationMinutes: 0 }] }), []);
  });
  it("reads weekdays as 0 = Sunday … 6 = Saturday", () => {
    assert.equal(weekdayOf("2026-11-22"), 0);
    assert.equal(weekdayOf("2026-11-24"), 2);
    assert.equal(weekdayOf("2026-11-28"), 6);
  });
  it("offers the server's alternatives: the next ones after, else the earliest", () => {
    const slots = ["10:00", "10:30", "11:00", "11:30"].map((s) => ({ startTime: s, endTime: s }));
    assert.deepEqual(alternativesFor(slots, "10:30").map((s) => s.startTime), ["11:00", "11:30"]);
    assert.deepEqual(alternativesFor(slots, "11:30").map((s) => s.startTime), ["10:00", "10:30"]);
  });
});

/* ---- Doctors, schedules and leave ---- */
describe("sample doctors", () => {
  it("returns six active labelled doctors with the planned fees and specializations", async () => {
    const { clinic } = setup();
    const page = await clinic.listDoctors();
    assert.equal(page.doctors.length, 6);
    assert.deepEqual(
      page.doctors.map((d) => [d.id, d.specialization, d.consultationFee, d.experienceYears]),
      [
        ["demo-doc-1", "General Medicine", 500, 8],
        ["demo-doc-2", "Paediatrics", 600, 11],
        ["demo-doc-3", "Cardiology", 1200, 15],
        ["demo-doc-4", "Dermatology", 700, 7],
        ["demo-doc-5", "Orthopaedics", 900, 12],
        ["demo-doc-6", "ENT", 650, 9],
      ],
    );
    for (const d of page.doctors) {
      assert.ok(d.isActive);
      assert.match(d.fullName, /\(Sample\)$/);
      assert.deepEqual(Object.keys(d).sort(), ["avatarUrl", "consultationFee", "experienceYears", "fullName", "id", "isActive", "qualification", "specialization"]);
      assert.equal(d.avatarUrl, null); // no sample photos: initials
    }
    assert.deepEqual(page.pagination, { page: 1, pageSize: 50, total: 6, totalPages: 1 });
  });

  it("filters by exact specialization, pages, and finds one doctor", async () => {
    const { clinic } = setup();
    assert.deepEqual((await clinic.listDoctors({ specialization: "ENT" })).doctors.map((d) => d.id), ["demo-doc-6"]);
    const p2 = await clinic.listDoctors({ page: 2, pageSize: 4 });
    assert.deepEqual(p2.doctors.map((d) => d.id), ["demo-doc-5", "demo-doc-6"]);
    assert.deepEqual(p2.pagination, { page: 2, pageSize: 4, total: 6, totalPages: 2 });
    assert.equal((await clinic.getDoctor("demo-doc-3")).fullName, "Dr. Vikram Rao (Sample)");
    await rejectsWith(clinic.getDoctor("nope"), 404, "DOCTOR_NOT_FOUND");
    assert.equal((await clinic.getClinicDoctors()).length, 6);
  });

  it("slots fit each weekly schedule exactly (count per working day)", async () => {
    const { clinic } = setup();
    const perDay: Record<string, number> = { "demo-doc-1": 28, "demo-doc-2": 16, "demo-doc-3": 8, "demo-doc-4": 12, "demo-doc-5": 9, "demo-doc-6": 12 };
    for (const s of DEMO_SCHEDULES) {
      // A working day 20+ days out with no seeded visit and outside the leave.
      let date = "2026-12-28";
      while (!s.days.includes(weekdayOf(date))) date = addDays(date, 1);
      const a = await clinic.getAvailability(s.doctorId, date);
      assert.equal(a.slots.length, perDay[s.doctorId], s.doctorId);
      assert.equal(a.timezone, "Asia/Kolkata");
      const sunday = await clinic.getAvailability(s.doctorId, "2026-12-27");
      assert.equal(sunday.slots.length, 0, `${s.doctorId} Sunday`);
    }
  });

  it("puts Dr. Fatima Shaikh on leave Monday–Wednesday of the first Monday on or after today + 7", async () => {
    assert.deepEqual(demoLeaveFor(TODAY), { startDate: "2026-12-14", endDate: "2026-12-16" });
    for (let i = 0; i < 7; i++) {
      const today = addDays("2027-01-04", i);
      const leave = demoLeaveFor(today);
      assert.equal(weekdayOf(leave.startDate), 1);
      assert.ok(leave.startDate >= addDays(today, 7) && leave.startDate < addDays(today, 14));
      assert.equal(leave.endDate, addDays(leave.startDate, 2));
    }
    const { clinic } = setup();
    for (const date of ["2026-12-14", "2026-12-15", "2026-12-16"]) {
      assert.equal((await clinic.getAvailability("demo-doc-6", date)).slots.length, 0, date);
    }
    assert.equal((await clinic.getAvailability("demo-doc-6", "2026-12-17")).slots.length, 12);
    assert.equal((await clinic.getAvailability("demo-doc-1", "2026-12-14")).slots.length, 28, "other doctors are not on leave");
  });

  it("enforces the 15-minute cut-off on today in Asia/Kolkata", async () => {
    // Monday 7 Dec 2026: 09:45 IST → Fatima's 10:00 is exactly 15 minutes away (hidden).
    const at0945 = setup({ now: new Date("2026-12-07T04:15:00Z") }).clinic;
    assert.equal((await at0945.getAvailability("demo-doc-6", "2026-12-07")).slots[0]?.startTime, "10:15");
    // 09:44 IST → 10:00 is 16 minutes away (shown).
    const at0944 = setup({ now: new Date("2026-12-07T04:14:00Z") }).clinic;
    assert.equal((await at0944.getAvailability("demo-doc-6", "2026-12-07")).slots[0]?.startTime, "10:00");
    // 23:50 UTC on Sunday the 6th is already Monday 05:20 in India: today is the 7th.
    const lateUtc = setup({ now: new Date("2026-12-06T23:50:00Z") }).clinic;
    assert.equal((await lateUtc.getAvailability("demo-doc-6", "2026-12-07")).slots.length, 12);
    await rejectsWith(lateUtc.getAvailability("demo-doc-6", "2026-12-06"), 400, "VALIDATION_ERROR");
  });

  it("enforces the date window: no past dates, nothing past 90 days, real dates only", async () => {
    const { clinic } = setup();
    await rejectsWith(clinic.getAvailability("demo-doc-1", "2026-12-01"), 400, "VALIDATION_ERROR");
    await rejectsWith(clinic.getAvailability("demo-doc-1", addDays(TODAY, 91)), 400, "VALIDATION_ERROR");
    for (const bad of ["2026-02-30", "2026-13-01", "2026-04-31", "2026-1-01", "", "20261228"]) {
      await rejectsWith(clinic.getAvailability("demo-doc-1", bad), 400, "VALIDATION_ERROR");
      await rejectsWith(clinic.bookAppointment({ doctorId: "demo-doc-1", date: bad, startTime: "10:00" }), 400, "VALIDATION_ERROR");
    }
    assert.ok(Array.isArray((await clinic.getAvailability("demo-doc-1", addDays(TODAY, 90))).slots));
  });
});

/* ---- Starting visits ---- */
describe("seeded visits", () => {
  const seeds = seedVisits(TODAY);

  it("has the seven records with the planned doctors, statuses and reasons", () => {
    assert.deepEqual(
      seeds.map((v) => [v.id, v.doctor.id, v.status]),
      [
        ["demo-apt-001", "demo-doc-1", "scheduled"],
        ["demo-apt-002", "demo-doc-2", "scheduled"],
        ["demo-apt-003", "demo-doc-3", "rescheduled"],
        ["demo-apt-004", "demo-doc-3", "scheduled"],
        ["demo-apt-005", "demo-doc-4", "cancelled"],
        ["demo-apt-006", "demo-doc-1", "completed"],
        ["demo-apt-007", "demo-doc-5", "completed"],
      ],
    );
    assert.equal(seeds[1]!.reason, "Routine child health consultation.");
  });

  it("links the replacement to the original, keeping doctor and reason, on a different date and time", () => {
    const [orig, repl] = [seeds[2]!, seeds[3]!];
    assert.equal(repl.rescheduledFrom, "demo-apt-003");
    assert.equal(repl.doctor.id, orig.doctor.id);
    assert.equal(repl.reason, orig.reason);
    assert.notEqual(repl.date, orig.date);
    assert.notEqual(repl.startTime, orig.startTime);
  });

  it("puts scheduled visits in the future and completed ones in the past", () => {
    for (const v of seeds) {
      if (v.status === "scheduled") assert.ok(v.date > TODAY, v.id);
      if (v.status === "completed") assert.ok(v.date < TODAY, v.id);
    }
  });

  it("every visit is a real slot on that doctor's working day, and none overlap", () => {
    for (const v of seeds) {
      const schedule = DEMO_SCHEDULES.find((s) => s.doctorId === v.doctor.id)!;
      assert.ok(schedule.days.includes(weekdayOf(v.date)), `${v.id} on a working day`);
      const slots = computeDemoFreeSlots({ isActive: true, blocks: schedule.blocks, onDayOff: false, booked: [], date: v.date, today: "2000-01-01", nowMinutes: 0 });
      assert.ok(slots.some((s) => `${s.startTime}:00` === v.startTime && `${s.endTime}:00` === v.endTime), `${v.id} is an exact slot`);
    }
    const active = seeds.filter((v) => v.status !== "cancelled" && v.status !== "rescheduled");
    for (const a of active) for (const b of active) {
      if (a.id >= b.id || a.doctor.id !== b.doctor.id || a.date !== b.date) continue;
      assert.ok(a.endTime <= b.startTime || b.endTime <= a.startTime, `${a.id} overlaps ${b.id}`);
    }
  });

  it("the replacement is genuinely bookable: free on a fresh doctor calendar", () => {
    const repl = seeds[3]!;
    const schedule = DEMO_SCHEDULES.find((s) => s.doctorId === repl.doctor.id)!;
    const others = seeds.filter((v) => v.id !== repl.id && v.doctor.id === repl.doctor.id && v.date === repl.date && v.status !== "cancelled" && v.status !== "rescheduled");
    const slots = computeDemoFreeSlots({ isActive: true, blocks: schedule.blocks, onDayOff: false, booked: others, date: repl.date, today: TODAY, nowMinutes: 10 * 60 });
    assert.ok(slots.some((s) => `${s.startTime}:00` === repl.startTime));
  });

  it("My Visits starts with 3 upcoming and 4 past", async () => {
    const { clinic } = setup();
    assert.deepEqual((await upcoming(clinic)).appointments.map((v) => v.id).sort(), ["demo-apt-001", "demo-apt-002", "demo-apt-004"]);
    assert.deepEqual((await past(clinic)).appointments.map((v) => v.id).sort(), ["demo-apt-003", "demo-apt-005", "demo-apt-006", "demo-apt-007"]);
    const view = (await past(clinic)).appointments[0]!;
    assert.deepEqual(Object.keys(view).sort(), ["date", "doctor", "endTime", "id", "reason", "rescheduledFrom", "startTime", "status"]);
    assert.deepEqual(Object.keys(view.doctor).sort(), ["fullName", "id", "specialization"]);
  });

  it("lists sort by date then time, filter by status and range, and page", async () => {
    const { clinic } = setup();
    const desc = await clinic.listMyAppointments({ order: "desc", page: 1, pageSize: 3 });
    assert.equal(desc.pagination.total, 7);
    assert.equal(desc.pagination.totalPages, 3);
    const all = (await clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 })).appointments;
    const keys = all.map((v) => `${v.date} ${v.startTime}`);
    assert.deepEqual(keys, [...keys].sort());
    assert.deepEqual((await clinic.getRecentAppointments(3)).map((v) => v.id), desc.appointments.map((v) => v.id));
    assert.deepEqual((await clinic.getScheduledFrom(TODAY)).map((v) => v.id), (await upcoming(clinic)).appointments.map((v) => v.id));
  });
});

/* ---- Booking, rescheduling, cancelling ---- */
describe("changes", () => {
  it("books a free slot, hides it afterwards, and emits the server's events", async () => {
    const { clinic, events } = setup();
    const before = await clinic.getAvailability("demo-doc-1", "2026-12-28");
    const visit = await clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "09:15", reason: "  Check  " });
    assert.equal(visit.status, "scheduled");
    assert.equal(visit.startTime, "09:15:00");
    assert.equal(visit.endTime, "09:30:00");
    assert.equal(visit.reason, "Check");
    assert.equal(visit.rescheduledFrom, null);
    assert.equal(visit.id, "demo-apt-008");
    const after = await clinic.getAvailability("demo-doc-1", "2026-12-28");
    assert.equal(after.slots.length, before.slots.length - 1);
    assert.ok(!after.slots.some((s) => s.startTime === "09:15"));
    assert.deepEqual(events, [
      { type: "appointment.changed", appointmentId: "demo-apt-008" },
      { type: "slots.changed", doctorId: "demo-doc-1", date: "2026-12-28" },
    ]);
    assert.equal((await clinic.getAppointment(visit.id)).id, visit.id);
  });

  it("refuses a taken slot with 409 SLOT_NOT_AVAILABLE and the server's alternatives", async () => {
    const { clinic } = setup();
    await clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "09:15" });
    await assert.rejects(
      clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "09:15" }),
      (e: unknown) =>
        e instanceof ApiError && e.status === 409 && e.code === "SLOT_NOT_AVAILABLE" &&
        JSON.stringify(e.alternatives.map((a) => a.startTime)) === JSON.stringify(["09:30", "09:45"]),
    );
    await rejectsWith(clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "09:20" }), 409, "SLOT_NOT_AVAILABLE");
    await rejectsWith(clinic.bookAppointment({ doctorId: "demo-doc-6", date: "2026-12-14", startTime: "09:00" }), 409, "SLOT_NOT_AVAILABLE");
    await rejectsWith(clinic.bookAppointment({ doctorId: "nope", date: "2026-12-28", startTime: "09:15" }), 404, "DOCTOR_NOT_FOUND");
  });

  it("reschedules: returns the new visit, marks the old one rescheduled, keeps doctor and reason", async () => {
    const { clinic, events } = setup();
    const fresh = await clinic.rescheduleAppointment("demo-apt-001", { date: "2026-12-29", startTime: "15:00" });
    assert.equal(fresh.rescheduledFrom, "demo-apt-001");
    assert.equal(fresh.doctor.id, "demo-doc-1");
    assert.equal(fresh.reason, "General health consultation.");
    assert.equal(fresh.status, "scheduled");
    const old = await clinic.getAppointment("demo-apt-001");
    assert.equal(old.status, "rescheduled");
    assert.equal(events.length, 4);
    assert.deepEqual(events.slice(0, 2), [
      { type: "appointment.changed", appointmentId: "demo-apt-001" },
      { type: "appointment.changed", appointmentId: fresh.id },
    ]);
    // The old time is free again.
    assert.ok((await clinic.getAvailability("demo-doc-1", old.date)).slots.some((s) => `${s.startTime}:00` === old.startTime));
  });

  it("refuses the same time, and on a taken slot keeps the old visit scheduled", async () => {
    const { clinic } = setup();
    const a = await clinic.getAppointment("demo-apt-001");
    await rejectsWith(clinic.rescheduleAppointment(a.id, { date: a.date, startTime: a.startTime.slice(0, 5) }), 409, "APPOINTMENT_NOT_CHANGEABLE");
    await clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-29", startTime: "15:00" });
    await rejectsWith(clinic.rescheduleAppointment(a.id, { date: "2026-12-29", startTime: "15:00" }), 409, "SLOT_NOT_AVAILABLE");
    assert.equal((await clinic.getAppointment(a.id)).status, "scheduled");
  });

  it("cancels an upcoming visit and frees its slot", async () => {
    const { clinic, events } = setup();
    const a = await clinic.getAppointment("demo-apt-002");
    const cancelled = await clinic.cancelAppointment(a.id);
    assert.equal(cancelled.status, "cancelled");
    assert.deepEqual(events, [
      { type: "appointment.changed", appointmentId: a.id },
      { type: "slots.changed", doctorId: "demo-doc-2", date: a.date },
    ]);
    assert.ok((await clinic.getAvailability("demo-doc-2", a.date)).slots.some((s) => `${s.startTime}:00` === a.startTime));
  });

  it("never changes completed, cancelled or moved visits, and 404s unknown ones", async () => {
    const { clinic } = setup();
    for (const id of ["demo-apt-006", "demo-apt-005", "demo-apt-003"]) {
      await rejectsWith(clinic.cancelAppointment(id), 409, "APPOINTMENT_NOT_CHANGEABLE");
      await rejectsWith(clinic.rescheduleAppointment(id, { date: "2026-12-29", startTime: "15:00" }), 409, "APPOINTMENT_NOT_CHANGEABLE");
    }
    await rejectsWith(clinic.getAppointment("demo-apt-999"), 404, "APPOINTMENT_NOT_FOUND");
    await rejectsWith(clinic.cancelAppointment("demo-apt-999"), 404, "APPOINTMENT_NOT_FOUND");
  });

  it("returns copies, so callers cannot change the store by mutating results", async () => {
    const { clinic } = setup();
    const a = await clinic.getAppointment("demo-apt-001");
    a.status = "cancelled";
    a.doctor.fullName = "x";
    const again = await clinic.getAppointment("demo-apt-001");
    assert.equal(again.status, "scheduled");
    assert.equal(again.doctor.fullName, "Dr. Ravi Sharma (Sample)");
  });
});

/* ---- Authentication and session lifecycle ---- */
describe("authentication and session lifecycle", () => {
  const everyOperation = (c: DemoClinic) => [
    () => c.listDoctors(),
    () => c.getDoctor("demo-doc-1"),
    () => c.getAvailability("demo-doc-1", "2026-12-28"),
    () => c.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" }),
    () => c.listMyAppointments({ order: "asc", page: 1, pageSize: 5 }),
    () => c.getAppointment("demo-apt-001"),
    () => c.rescheduleAppointment("demo-apt-002", { date: "2026-12-29", startTime: "10:00" }),
    () => c.getScheduledFrom(TODAY),
    () => c.getRecentAppointments(),
    () => c.getClinicDoctors(),
    () => c.cancelAppointment("demo-apt-004"),
  ];

  it("verifies with the server exactly once per public operation (all 11)", async () => {
    const t = setup();
    const ops = everyOperation(t.clinic);
    assert.equal(ops.length, 11);
    for (const [i, op] of ops.entries()) {
      const before = t.calls();
      await op();
      assert.equal(t.calls() - before, 1, `operation ${i}`);
    }
  });

  it("no session: rethrows the 401 unchanged and returns nothing", async () => {
    const t = setup({ verify: async () => { throw unauthorized(); } });
    for (const op of everyOperation(t.clinic)) {
      await assert.rejects(op(), (e: unknown) => e instanceof ApiError && e.status === 401 && e.code === "UNAUTHENTICATED");
    }
  });

  it("a failed verification never reads or changes sample data (book, reschedule, cancel)", async () => {
    const t = setup();
    const snapshot = JSON.stringify((await t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 })).appointments);
    const network = new ApiError(0, "NETWORK", "Could not reach the server");
    t.setVerify(async () => { throw network; });
    t.events.length = 0;
    await assert.rejects(t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" }), (e) => e === network);
    await assert.rejects(t.clinic.rescheduleAppointment("demo-apt-001", { date: "2026-12-29", startTime: "15:00" }), (e) => e === network);
    await assert.rejects(t.clinic.cancelAppointment("demo-apt-002"), (e) => e === network);
    assert.equal(t.events.length, 0);
    t.setVerify(asPatient("patient-a"));
    assert.equal(JSON.stringify((await t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 })).appointments), snapshot);
  });

  it("expired access token with a successful refresh: same patient, bookings kept", async () => {
    const t = setup();
    const booked = await t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" });
    // getOwnPatient → authedRequest got a 401, refreshed through the shared refresh, retried: same id.
    let refreshed = false;
    t.setVerify(async () => {
      refreshed = true;
      return { id: "patient-a" };
    });
    assert.equal((await t.clinic.getAppointment(booked.id)).id, booked.id);
    assert.ok(refreshed);
  });

  it("invalid or revoked session (refresh refused): 401, sample data dropped", async () => {
    const t = setup();
    const booked = await t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" });
    t.setVerify(async () => { throw unauthorized(); });
    await rejectsWith(t.clinic.getAppointment(booked.id), 401, "UNAUTHENTICATED");
    t.setVerify(asPatient("patient-a"));
    await rejectsWith(t.clinic.getAppointment(booked.id), 404, "APPOINTMENT_NOT_FOUND");
  });

  it("sign-out drops the store; signing back in starts from the starting visits", async () => {
    const t = setup();
    const booked = await t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" });
    t.setVerify(async () => { throw unauthorized(); }); // the session was cleared by signOut
    await rejectsWith(t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 }), 401, "UNAUTHENTICATED");
    t.setVerify(asPatient("patient-a"));
    const all = (await t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 })).appointments;
    assert.equal(all.length, 7);
    assert.ok(!all.some((v) => v.id === booked.id));
  });

  it("account switch: B never sees A's visits, and switching back gives A a fresh start", async () => {
    const t = setup();
    const aBooking = await t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" });
    t.setVerify(asPatient("patient-b"));
    const bAll = (await t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 50 })).appointments;
    assert.equal(bAll.length, 7);
    assert.ok(!bAll.some((v) => v.id === aBooking.id));
    await rejectsWith(t.clinic.getAppointment(aBooking.id), 404, "APPOINTMENT_NOT_FOUND");
    assert.ok((await t.clinic.getAvailability("demo-doc-1", "2026-12-28")).slots.some((s) => s.startTime === "10:30"), "A's slot is free for B");
    t.setVerify(asPatient("patient-a"));
    await rejectsWith(t.clinic.getAppointment(aBooking.id), 404, "APPOINTMENT_NOT_FOUND");
  });

  it("a patient without a profile gets 404 PATIENT_NOT_FOUND", async () => {
    const t = setup({ verify: async () => null });
    await rejectsWith(t.clinic.listMyAppointments({ order: "asc", page: 1, pageSize: 5 }), 404, "PATIENT_NOT_FOUND");
    await rejectsWith(t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" }), 404, "PATIENT_NOT_FOUND");
  });

  it("network and server errors pass through unchanged and keep the store", async () => {
    const t = setup();
    const booked = await t.clinic.bookAppointment({ doctorId: "demo-doc-1", date: "2026-12-28", startTime: "10:30" });
    for (const err of [new ApiError(0, "NETWORK", "Could not reach the server"), new ApiError(500, "INTERNAL_SERVER_ERROR", "Something went wrong")]) {
      t.setVerify(async () => { throw err; });
      await assert.rejects(t.clinic.getAppointment(booked.id), (e) => e === err);
    }
    t.setVerify(asPatient("patient-a"));
    assert.equal((await t.clinic.getAppointment(booked.id)).id, booked.id);
  });

  it("does not trust local state: a rejecting server check always fails, even right after success", async () => {
    const t = setup();
    await t.clinic.listDoctors();
    t.setVerify(async () => { throw unauthorized(); });
    await rejectsWith(t.clinic.listDoctors(), 401, "UNAUTHENTICATED");
  });
});

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Keep the doctors import used for the label check below.
it("every sample doctor name ends in (Sample)", () => {
  for (const d of DEMO_DOCTORS) assert.match(d.fullName, /\(Sample\)$/);
});

describe("plan 54: month availability and favourites (sample, in memory)", () => {
  it("counts free times per date from today to the end of the month, matching the one-date view", async () => {
    const { clinic } = setup();
    const month = await clinic.getMonthAvailability("demo-doc-1", "2026-12");
    assert.equal(month.days[0]!.date, "2026-12-02"); // today (Wednesday): no past dates
    assert.equal(month.days.at(-1)!.date, "2026-12-31");
    for (const d of month.days.slice(0, 7)) {
      const one = await clinic.getAvailability("demo-doc-1", d.date);
      assert.equal(d.freeSlots, one.slots.length, d.date);
    }
  });

  it("refuses months outside the 90-day window and unknown doctors", async () => {
    const { clinic } = setup();
    await assert.rejects(clinic.getMonthAvailability("demo-doc-1", "2026-11"), (e: ApiError) => e.code === "VALIDATION_ERROR");
    await assert.rejects(clinic.getMonthAvailability("demo-doc-1", "2027-04"), (e: ApiError) => e.code === "VALIDATION_ERROR");
    await assert.rejects(clinic.getMonthAvailability("nope", "2026-12"), (e: ApiError) => e.code === "DOCTOR_NOT_FOUND");
  });

  it("adds and removes favourites idempotently, per patient, verifying the patient each call", async () => {
    const { clinic, calls, setVerify } = setup();
    assert.deepEqual(await clinic.listFavouriteDoctors(), []);
    await clinic.addFavouriteDoctor("demo-doc-2");
    await clinic.addFavouriteDoctor("demo-doc-2");
    assert.deepEqual(await clinic.listFavouriteDoctors(), ["demo-doc-2"]);
    await assert.rejects(clinic.addFavouriteDoctor("nope"), (e: ApiError) => e.code === "DOCTOR_NOT_FOUND");
    setVerify(asPatient("patient-b"));
    assert.deepEqual(await clinic.listFavouriteDoctors(), []);
    setVerify(asPatient("patient-a"));
    await clinic.removeFavouriteDoctor("demo-doc-2");
    await clinic.removeFavouriteDoctor("demo-doc-2");
    assert.equal(calls(), 8); // one server check per call
  });
});
