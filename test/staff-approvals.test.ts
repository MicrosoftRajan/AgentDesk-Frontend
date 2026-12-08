/// <reference types="node" />
/* Plan 36a: the staff sample store and approval rules (development demo mode only). Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

import { SAMPLE_ADMIN, SAMPLE_RECEPTIONIST, seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { isStaffDemoEnabled } from "../src/features/staff/demo/mode.ts";
import {
  approve,
  expireDue,
  pendingRequests,
  reject,
  requestStats,
  requestsBy,
  sampleSlots,
  submitRequest,
  type Refusal,
} from "../src/features/staff/demo/rules.ts";
import { freeSlots } from "../src/features/staff/demo/slots.ts";
import { createStaffDemoStore } from "../src/features/staff/demo/store.ts";
import type { Actor, StaffDemoState } from "../src/features/staff/demo/types.ts";

/* Wednesday 2 Dec 2026, 10:00 in India (04:30 UTC). Sample working days: Thu 3, Fri 4, Sat 5 Dec. */
const NOW = new Date("2026-12-02T04:30:00Z");
const TODAY = "2026-12-02";
const D1 = "2026-12-03";
const D2 = "2026-12-04";
const D3 = "2026-12-05";
const later = (minutes: number, from = NOW) => new Date(from.getTime() + minutes * 60_000);

const ADMIN = SAMPLE_ADMIN;
const RECEPTION = SAMPLE_RECEPTIONIST;
const OTHER_ADMIN: Actor = { userId: "another-admin", role: "admin" };

const seed = () => seedStaffDemo(NOW);
const visitOf = (s: StaffDemoState, id: string) => s.visits.find((v) => v.id === id)!;
const requestOf = (s: StaffDemoState, id: string) => s.requests.find((r) => r.id === id)!;
const refused = (r: { ok: boolean }, code: Refusal["code"]) => {
  assert.equal(r.ok, false);
  assert.equal((r as Refusal).code, code);
  return r as Refusal;
};
function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  assert.equal(r.ok, true, (r as unknown as Refusal).message);
  return r as Extract<T, { ok: true }>;
}

describe("staff demo mode switch", () => {
  it("is on only in a development build with the flag set to 1", () => {
    assert.equal(isStaffDemoEnabled({ dev: true, flag: "1" }), true);
    assert.equal(isStaffDemoEnabled({ dev: false, flag: "1" }), false);
    assert.equal(isStaffDemoEnabled({ dev: true, flag: undefined }), false);
    assert.equal(isStaffDemoEnabled({ dev: true, flag: "true" }), false);
  });
});

describe("sample seed", () => {
  it("has pending, approved, rejected and expired examples, and stats come from the data", () => {
    const s = seed();
    assert.deepEqual(requestStats(s), { pending: 3, approved: 1, rejected: 1, expired: 1, total: 6 });
    assert.deepEqual(
      pendingRequests(s).map((r) => r.id),
      ["sreq-3", "sreq-2", "sreq-1"],
      "oldest first",
    );
    assert.equal(requestsBy(s, RECEPTION.userId).length, 6);
  });

  it("is clearly labelled and carries no phone numbers", () => {
    const s = seed();
    for (const p of [...s.patients, ...s.doctors]) assert.ok(p.fullName.endsWith("(Sample)"), p.fullName);
    assert.ok(!JSON.stringify(s).includes("phone"));
  });

  it("is consistent: the approved cancellation's visit is cancelled, the rejected one's is untouched", () => {
    const s = seed();
    assert.equal(visitOf(s, "svis-4").status, "cancelled");
    assert.equal(visitOf(s, "svis-5").status, "scheduled");
    assert.equal(visitOf(s, "svis-5").date, D2);
  });
});

describe("cancellation requests", () => {
  it("approval cancels only the sample visit and records history", () => {
    const s = seed();
    const r = ok(approve(s, "sreq-1", ADMIN, NOW));
    assert.equal(visitOf(r.state, "svis-1").status, "cancelled");
    assert.equal(r.request.status, "approved");
    assert.deepEqual(r.request.decidedBy, ADMIN);
    assert.equal(r.state.history.at(-1)!.action, "approved");
    assert.equal(visitOf(s, "svis-1").status, "scheduled", "input state is not changed");
  });

  it("rejection keeps the original visit and records history", () => {
    const r = ok(reject(seed(), "sreq-1", ADMIN, NOW, "  Patient confirmed by phone  "));
    assert.equal(visitOf(r.state, "svis-1").status, "scheduled");
    assert.equal(r.request.status, "rejected");
    assert.equal(r.request.note, "Patient confirmed by phone");
    assert.equal(r.state.history.at(-1)!.action, "rejected");
  });
});

describe("rescheduling requests", () => {
  it("approval marks the old visit rescheduled and books the new time", () => {
    const r = ok(approve(seed(), "sreq-2", ADMIN, NOW));
    assert.equal(visitOf(r.state, "svis-2").status, "rescheduled");
    const moved = visitOf(r.state, r.request.resultVisitId!);
    assert.deepEqual(
      { date: moved.date, start: moved.startTime, end: moved.endTime, status: moved.status, from: moved.rescheduledFrom, doctor: moved.doctorId },
      { date: D2, start: "11:00", end: "11:20", status: "scheduled", from: "svis-2", doctor: "sdoc-2" },
    );
  });

  it("rejection leaves the original time unchanged", () => {
    const s = seed();
    const r = ok(reject(s, "sreq-2", ADMIN, NOW));
    assert.deepEqual(visitOf(r.state, "svis-2"), visitOf(s, "svis-2"));
    assert.equal(r.state.visits.length, s.visits.length);
  });

  it("checks the slot again on approval: a slot taken meanwhile is refused and the request stays pending", () => {
    // A second request asks for the same time as sreq-2 (Dr Mehta, D2 11:00).
    const sub = ok(submitRequest(seed(), { kind: "reschedule", visitId: "svis-8", date: D2, startTime: "11:00" }, RECEPTION, NOW));
    const first = ok(approve(sub.state, "sreq-2", ADMIN, NOW));
    const second = refused(approve(first.state, sub.request.id, ADMIN, NOW), "SLOT_NOT_AVAILABLE");
    assert.ok(second.alternatives && second.alternatives.length > 0);
    assert.equal(second.state, undefined);
    assert.equal(requestOf(first.state, sub.request.id).status, "pending");
  });
});

describe("expiry (30 minutes)", () => {
  it("a new request expires exactly 30 minutes after it is sent", () => {
    const sub = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, RECEPTION, NOW));
    assert.equal(Date.parse(sub.request.expiresAt) - NOW.getTime(), 30 * 60_000);
    ok(approve(sub.state, sub.request.id, ADMIN, new Date(later(30).getTime() - 1)));
    const at30 = refused(approve(sub.state, sub.request.id, ADMIN, later(30)), "EXPIRED");
    assert.equal(requestOf(at30.state!, sub.request.id).status, "expired");
    assert.equal(at30.state!.history.at(-1)!.action, "expired");
    assert.equal(visitOf(at30.state!, "svis-7").status, "scheduled");
  });

  it("an expired request cannot be rejected either", () => {
    const sub = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, RECEPTION, NOW));
    refused(reject(sub.state, sub.request.id, ADMIN, later(31)), "EXPIRED");
  });

  it("expireDue expires only overdue pending requests and is a no-op otherwise", () => {
    const s = seed();
    assert.equal(expireDue(s, NOW).state, s, "same object when nothing is due");
    const r = expireDue(s, later(2)); // sreq-3 was sent 28 minutes ago
    assert.deepEqual(r.expired, ["sreq-3"]);
    assert.equal(requestOf(r.state, "sreq-3").status, "expired");
    assert.equal(requestOf(r.state, "sreq-1").status, "pending");
  });
});

describe("duplicate decisions", () => {
  it("a decided request takes no second decision", () => {
    const first = ok(approve(seed(), "sreq-1", ADMIN, NOW));
    refused(approve(first.state, "sreq-1", ADMIN, NOW), "NOT_PENDING");
    refused(reject(first.state, "sreq-1", OTHER_ADMIN, NOW), "NOT_PENDING");
    refused(approve(seed(), "sreq-4", ADMIN, NOW), "NOT_PENDING");
    refused(reject(seed(), "sreq-6", ADMIN, NOW), "NOT_PENDING");
  });

  it("a visit can have only one pending request", () => {
    refused(submitRequest(seed(), { kind: "reschedule", visitId: "svis-1", date: D3, startTime: "15:00" }, RECEPTION, NOW), "DUPLICATE_REQUEST");
  });
});

describe("permissions", () => {
  it("a receptionist can neither approve nor reject, including their own request", () => {
    const sub = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, RECEPTION, NOW));
    refused(approve(sub.state, sub.request.id, RECEPTION, NOW), "FORBIDDEN");
    refused(reject(sub.state, sub.request.id, RECEPTION, NOW), "FORBIDDEN");
    refused(approve(seed(), "sreq-1", RECEPTION, NOW), "FORBIDDEN");
  });

  it("an admin can approve and reject", () => {
    ok(approve(seed(), "sreq-1", ADMIN, NOW));
    ok(reject(seed(), "sreq-2", OTHER_ADMIN, NOW));
  });

  it("an admin can neither approve nor reject a request they sent; another admin can", () => {
    const sub = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, ADMIN, NOW));
    const self = refused(approve(sub.state, sub.request.id, ADMIN, NOW), "SELF_DECISION");
    assert.equal(self.state, undefined, "nothing changes");
    refused(reject(sub.state, sub.request.id, ADMIN, NOW), "SELF_DECISION");
    assert.equal(requestOf(sub.state, sub.request.id).status, "pending");
    const other = ok(approve(sub.state, sub.request.id, OTHER_ADMIN, NOW));
    assert.deepEqual(other.request.decidedBy, OTHER_ADMIN);
  });

  it("checks the role before self-decision, and a decided own request is simply not pending", () => {
    const own = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, RECEPTION, NOW));
    refused(approve(own.state, own.request.id, RECEPTION, NOW), "FORBIDDEN");
    const mine = ok(submitRequest(seed(), { kind: "cancel", visitId: "svis-7" }, ADMIN, NOW));
    const decided = ok(reject(mine.state, mine.request.id, OTHER_ADMIN, NOW));
    refused(approve(decided.state, mine.request.id, ADMIN, NOW), "NOT_PENDING");
  });
});

describe("submitting requests", () => {
  const base = seed();

  it("refuses a cancelled visit, an unknown visit and a visit that has started", () => {
    refused(submitRequest(base, { kind: "cancel", visitId: "svis-4" }, RECEPTION, NOW), "VISIT_NOT_CHANGEABLE");
    refused(submitRequest(base, { kind: "cancel", visitId: "nope" }, RECEPTION, NOW), "NOT_FOUND");
    const started: StaffDemoState = {
      ...base,
      visits: [...base.visits, { ...visitOf(base, "svis-7"), id: "svis-today", date: TODAY, startTime: "09:45", endTime: "10:00" }],
    };
    refused(submitRequest(started, { kind: "cancel", visitId: "svis-today" }, RECEPTION, NOW), "VISIT_NOT_CHANGEABLE");
  });

  it("refuses the same time, a day outside the window, a bad input and a busy slot (with alternatives)", () => {
    refused(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: D3, startTime: "11:00" }, RECEPTION, NOW), "SAME_TIME");
    refused(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: "2027-03-15", startTime: "09:00" }, RECEPTION, NOW), "OUTSIDE_WINDOW");
    refused(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: D1, startTime: "9am" }, RECEPTION, NOW), "INVALID_INPUT");
    // Dr Rao (sdoc-1) already sees svis-1 on D1 at 09:00.
    const busy = refused(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: D1, startTime: "09:00" }, RECEPTION, NOW), "SLOT_NOT_AVAILABLE");
    assert.deepEqual(
      busy.alternatives!.map((a) => a.startTime),
      ["09:15", "09:30"],
    );
    // Sunday 6 Dec: no hours.
    refused(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: "2026-12-06", startTime: "09:00" }, RECEPTION, NOW), "SLOT_NOT_AVAILABLE");
  });

  it("creates a pending request with a history row, and the visit is not changed yet", () => {
    const r = ok(submitRequest(base, { kind: "reschedule", visitId: "svis-7", date: D1, startTime: "15:00", reason: " Prefers afternoon " }, RECEPTION, NOW));
    assert.equal(r.request.status, "pending");
    assert.equal(r.request.reason, "Prefers afternoon");
    assert.deepEqual(r.request.requested, { date: D1, startTime: "15:00" });
    assert.equal(r.state.history.at(-1)!.action, "submitted");
    assert.deepEqual(visitOf(r.state, "svis-7"), visitOf(base, "svis-7"));
  });
});

describe("sample free times", () => {
  it("hides today's slots that start within 15 minutes (a slot exactly 15 minutes away included)", () => {
    const slots = freeSlots({ date: TODAY, now: NOW, blocks: [{ weekday: 3, start: "09:00", end: "11:00" }], slotMinutes: 15, booked: [] });
    assert.deepEqual(
      slots.map((s) => s.startTime),
      ["10:30", "10:45"],
    );
  });

  it("hides slots that overlap a booked visit, not just exact matches", () => {
    const slots = freeSlots({
      date: D1,
      now: NOW,
      blocks: [{ weekday: 4, start: "09:00", end: "10:00" }],
      slotMinutes: 15,
      booked: [{ startTime: "09:10", endTime: "09:40" }],
    });
    assert.deepEqual(
      slots.map((s) => s.startTime),
      ["09:45"],
    );
  });

  it("frees the moving visit's own time", () => {
    const s = seed();
    assert.ok(!sampleSlots(s, "sdoc-1", D1, NOW).some((x) => x.startTime === "09:00"));
    assert.ok(sampleSlots(s, "sdoc-1", D1, NOW, "svis-1").some((x) => x.startTime === "09:00"));
  });
});

describe("shared store", () => {
  const make = () => {
    let now = NOW;
    const store = createStaffDemoStore({ now: () => now, seed: seedStaffDemo });
    return { store, setNow: (d: Date) => (now = d) };
  };

  it("notifies every subscriber once per change, and not on a refusal", () => {
    const { store } = make();
    let a = 0;
    let b = 0;
    store.subscribe(() => a++);
    const stopB = store.subscribe(() => b++);
    ok(store.approve("sreq-1", ADMIN));
    assert.deepEqual([a, b], [1, 1]);
    refused(store.approve("sreq-1", RECEPTION), "FORBIDDEN");
    refused(store.approve("sreq-1", ADMIN), "NOT_PENDING");
    assert.deepEqual([a, b], [1, 1]);
    stopB();
    ok(store.reject("sreq-2", ADMIN));
    assert.deepEqual([a, b], [2, 1]);
  });

  it("every reader sees the same decision (the admin's approval is the receptionist's status)", () => {
    const { store } = make();
    const sub = ok(store.submit({ kind: "cancel", visitId: "svis-7" }, RECEPTION));
    ok(store.approve(sub.request.id, ADMIN));
    const mine = requestsBy(store.getSnapshot(), RECEPTION.userId).find((r) => r.id === sub.request.id)!;
    assert.equal(mine.status, "approved");
    assert.equal(visitOf(store.getSnapshot(), "svis-7").status, "cancelled");
  });

  it("snapshots are frozen and replaced, never changed in place", () => {
    const { store } = make();
    const before = store.getSnapshot();
    assert.throws(() => (before.requests as unknown[]).push({}));
    assert.throws(() => {
      (before.visits[0] as { status: string }).status = "cancelled";
    });
    ok(store.approve("sreq-1", ADMIN));
    assert.notEqual(store.getSnapshot(), before);
    assert.equal(visitOf(before, "svis-1").status, "scheduled");
  });

  it("tick expires due requests and notifies; a quiet tick does nothing", () => {
    const { store, setNow } = make();
    let calls = 0;
    store.subscribe(() => calls++);
    store.tick();
    assert.equal(calls, 0);
    setNow(later(2));
    store.tick();
    assert.equal(calls, 1);
    assert.equal(requestOf(store.getSnapshot(), "sreq-3").status, "expired");
  });

  it("an action on an overdue request records the expiry and is refused", () => {
    const { store, setNow } = make();
    setNow(later(3));
    refused(store.approve("sreq-3", ADMIN), "NOT_PENDING"); // expired by the pre-action sweep
    assert.equal(requestOf(store.getSnapshot(), "sreq-3").status, "expired");
    assert.equal(visitOf(store.getSnapshot(), "svis-3").status, "scheduled");
  });
});

describe("isolation", () => {
  const dir = join(import.meta.dirname, "../src/features/staff/demo");
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts"));

  it("never imports patient demo fixtures, the real API, or device storage, and never logs", () => {
    assert.ok(files.length >= 7);
    for (const f of files) {
      const src = readFileSync(join(dir, f), "utf8");
      assert.doesNotMatch(src, /patients\/fixtures/, f);
      assert.doesNotMatch(src, /shared\/api|authedRequest|fetch\(/, f);
      assert.doesNotMatch(src, /AsyncStorage|localStorage|SecureStore|sessionStorage/, f);
      assert.doesNotMatch(src, /console\./, f);
    }
  });

  it("loads the store only behind the literal development guard", () => {
    const index = readFileSync(join(dir, "index.ts"), "utf8");
    assert.match(index, /if \(__DEV__ && process\.env\.EXPO_PUBLIC_DEMO_DATA === "1"\) \{[\s\S]*require\("\.\/store"\)/);
  });
});

/* Plan 36d: sample-only booking requests in the same store and rules. */
describe("booking requests", () => {
  const book = (over: Partial<{ patientId: string; doctorId: string; date: string; startTime: string; reason: string }> = {}) => ({
    kind: "book" as const,
    patientId: "spat-4",
    doctorId: "sdoc-3",
    date: D1,
    startTime: "16:00",
    ...over,
  });

  it("submits a pending booking with no visit yet, a 30-minute expiry and a history row", () => {
    const s = seed();
    const r = ok(submitRequest(s, book({ reason: " First visit " }), RECEPTION, NOW));
    assert.equal(r.request.kind, "book");
    assert.equal(r.request.visitId, null);
    assert.deepEqual(r.request.booking, { patientId: "spat-4", doctorId: "sdoc-3" });
    assert.deepEqual(r.request.requested, { date: D1, startTime: "16:00" });
    assert.equal(r.request.reason, "First visit");
    assert.equal(Date.parse(r.request.expiresAt) - NOW.getTime(), 30 * 60_000);
    assert.equal(r.state.visits.length, s.visits.length, "no visit is created by submitting");
    assert.equal(r.state.history.at(-1)!.action, "submitted");
  });

  it("refuses unknown patient or doctor, bad input, out-of-window, busy slots and an identical pending booking", () => {
    const s = seed();
    refused(submitRequest(s, book({ patientId: "nobody" }), RECEPTION, NOW), "NOT_FOUND");
    refused(submitRequest(s, book({ doctorId: "nobody" }), RECEPTION, NOW), "NOT_FOUND");
    refused(submitRequest(s, book({ startTime: "4pm" }), RECEPTION, NOW), "INVALID_INPUT");
    refused(submitRequest(s, book({ date: "2027-03-15" }), RECEPTION, NOW), "OUTSIDE_WINDOW");
    // Dr Qureshi (sdoc-3) has svis-6 on D3 at 10:00.
    const busy = refused(submitRequest(s, book({ date: D3, startTime: "10:00" }), RECEPTION, NOW), "SLOT_NOT_AVAILABLE");
    assert.ok(busy.alternatives!.length > 0);
    refused(submitRequest(s, book({ date: "2026-12-06", startTime: "10:00" }), RECEPTION, NOW), "SLOT_NOT_AVAILABLE");
    refused(submitRequest(s, book({ date: TODAY, startTime: "10:00" }), RECEPTION, NOW), "SLOT_NOT_AVAILABLE");
    const first = ok(submitRequest(s, book(), RECEPTION, NOW));
    refused(submitRequest(first.state, book(), OTHER_ADMIN, NOW), "DUPLICATE_REQUEST");
  });

  it("approval checks the slot again and creates the sample visit exactly once", () => {
    const sub = ok(submitRequest(seed(), book(), RECEPTION, NOW));
    const r = ok(approve(sub.state, sub.request.id, ADMIN, NOW));
    const created = r.state.visits.filter((v) => v.id === r.request.resultVisitId);
    assert.equal(created.length, 1);
    assert.deepEqual(
      { patient: created[0]!.patientId, doctor: created[0]!.doctorId, date: created[0]!.date, start: created[0]!.startTime, end: created[0]!.endTime, status: created[0]!.status },
      { patient: "spat-4", doctor: "sdoc-3", date: D1, start: "16:00", end: "16:30", status: "scheduled" },
    );
    assert.equal(r.state.visits.length, sub.state.visits.length + 1);
    refused(approve(r.state, sub.request.id, OTHER_ADMIN, NOW), "NOT_PENDING");
    refused(reject(r.state, sub.request.id, OTHER_ADMIN, NOW), "NOT_PENDING");
  });

  it("a slot taken before approval is refused, the booking stays pending and nothing is created", () => {
    const a = ok(submitRequest(seed(), book(), RECEPTION, NOW));
    const b = ok(submitRequest(a.state, book({ patientId: "spat-5" }), RECEPTION, NOW));
    const first = ok(approve(b.state, a.request.id, ADMIN, NOW));
    const second = refused(approve(first.state, b.request.id, ADMIN, NOW), "SLOT_NOT_AVAILABLE");
    assert.ok(second.alternatives!.length > 0);
    assert.equal(requestOf(first.state, b.request.id).status, "pending");
    assert.equal(first.state.visits.filter((v) => v.patientId === "spat-5" && v.date === D1).length, 0);
  });

  it("rejected and expired bookings never create a visit", () => {
    const s = seed();
    const sub = ok(submitRequest(s, book(), RECEPTION, NOW));
    const rejected = ok(reject(sub.state, sub.request.id, ADMIN, NOW, "Doctor on leave"));
    assert.equal(rejected.state.visits.length, s.visits.length);
    const expired = refused(approve(sub.state, sub.request.id, ADMIN, later(30)), "EXPIRED");
    assert.equal(requestOf(expired.state!, sub.request.id).status, "expired");
    assert.equal(expired.state!.visits.length, s.visits.length);
    const swept = expireDue(sub.state, later(30)).state;
    assert.equal(swept.visits.length, s.visits.length);
  });

  it("keeps the permission rules: receptionists never decide, admins never decide their own booking", () => {
    const desk = ok(submitRequest(seed(), book(), RECEPTION, NOW));
    refused(approve(desk.state, desk.request.id, RECEPTION, NOW), "FORBIDDEN");
    const own = ok(submitRequest(seed(), book(), ADMIN, NOW));
    refused(approve(own.state, own.request.id, ADMIN, NOW), "SELF_DECISION");
    ok(approve(own.state, own.request.id, OTHER_ADMIN, NOW));
  });

  it("cancellation and rescheduling still behave exactly as before", () => {
    const s = seed();
    const c = ok(approve(s, "sreq-1", ADMIN, NOW));
    assert.equal(visitOf(c.state, "svis-1").status, "cancelled");
    const m = ok(approve(s, "sreq-2", ADMIN, NOW));
    assert.equal(visitOf(m.state, "svis-2").status, "rescheduled");
  });
});
