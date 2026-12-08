/// <reference types="node" />
/* Plan 36c: receptionist requests on the shared staff sample store. Run with `npm test`. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, it } from "node:test";

import { approve, reject, type Refusal } from "../src/features/staff/demo/rules.ts";
import { SAMPLE_RECEPTIONIST, seedStaffDemo } from "../src/features/staff/demo/seed.ts";
import { createStaffDemoStore } from "../src/features/staff/demo/store.ts";
import type { Actor } from "../src/features/staff/demo/types.ts";
import { blockedReason, filterRequests, refusalMessage, toRequestView } from "../src/features/staff/lib/approvals.ts";
import {
  eligibleVisits,
  myRequestCounts,
  myRequests,
  ownRequest,
  parseRequestKind,
  requestSummary,
  rescheduleSlots,
} from "../src/features/staff/lib/requests.ts";
import { activeStaffItem, navFor, staffPageTitle } from "../src/features/staff/nav.ts";
import { staffPaths } from "../src/features/staff/paths.ts";

/* Wednesday 2 Dec 2026, 10:00 in India. Sample working days: Thu 3, Fri 4, Sat 5 Dec. */
const NOW = new Date("2026-12-02T04:30:00Z");
const TODAY = "2026-12-02";
const D1 = "2026-12-03";
const D3 = "2026-12-05";
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

const ME: Actor = { userId: "real-receptionist-id", role: "receptionist" };
const OTHER_DESK: Actor = { userId: "other-receptionist-id", role: "receptionist" };
const ADMIN: Actor = { userId: "real-admin-id", role: "admin" };

function makeStore() {
  let now = NOW;
  const store = createStaffDemoStore({ now: () => now, seed: seedStaffDemo });
  return { store, setNow: (d: Date) => (now = d) };
}
function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  assert.equal(r.ok, true, (r as unknown as Refusal).message);
  return r as Extract<T, { ok: true }>;
}
const refused = (r: { ok: boolean }, code: Refusal["code"]) => {
  assert.equal(r.ok, false);
  assert.equal((r as Refusal).code, code);
  return r as Refusal;
};

describe("ownership", () => {
  it("a newly signed-in receptionist starts with no requests (seed requests belong to a placeholder user)", () => {
    const s = seedStaffDemo(NOW);
    assert.deepEqual(myRequests(s, ME.userId, "all"), []);
    assert.deepEqual(myRequestCounts(s, ME.userId), { pending: 0, approved: 0, rejected: 0, expired: 0, total: 0 });
    assert.equal(myRequests(s, SAMPLE_RECEPTIONIST.userId, "all").length, 6);
  });

  it("each receptionist sees only their own requests, and someone else's is 'not found'", () => {
    const { store } = makeStore();
    const mine = ok(store.submit({ kind: "cancel", visitId: "svis-7" }, ME));
    const theirs = ok(store.submit({ kind: "cancel", visitId: "svis-8" }, OTHER_DESK));
    const s = store.getSnapshot();
    assert.deepEqual(myRequests(s, ME.userId, "all").map((r) => r.id), [mine.request.id]);
    assert.deepEqual(myRequests(s, OTHER_DESK.userId, "pending").map((r) => r.id), [theirs.request.id]);
    assert.equal(ownRequest(s, ME.userId, mine.request.id)?.id, mine.request.id);
    assert.equal(ownRequest(s, ME.userId, theirs.request.id), null);
    assert.equal(ownRequest(s, ME.userId, "sreq-1"), null);
  });
});

describe("submitting a cancellation", () => {
  it("creates one pending request that expires in 30 minutes, and leaves the visit unchanged", () => {
    const { store } = makeStore();
    const r = ok(store.submit({ kind: "cancel", visitId: "svis-7", reason: "  Patient called  " }, ME));
    assert.equal(r.request.status, "pending");
    assert.equal(r.request.reason, "Patient called");
    assert.deepEqual(r.request.requestedBy, ME);
    assert.equal(Date.parse(r.request.expiresAt) - NOW.getTime(), 30 * 60_000);
    const s = store.getSnapshot();
    assert.equal(s.visits.find((v) => v.id === "svis-7")!.status, "scheduled");
    assert.equal(s.history.at(-1)!.action, "submitted");
    assert.deepEqual(myRequestCounts(s, ME.userId), { pending: 1, approved: 0, rejected: 0, expired: 0, total: 1 });
  });

  it("asks rather than claims, in the confirmation", () => {
    const item = eligibleVisits(seedStaffDemo(NOW), NOW).find((e) => e.visit.id === "svis-7")!;
    assert.equal(
      requestSummary(item, "cancel", TODAY),
      "Ask an admin to cancel Vikram Singh (Sample)'s visit with Dr Kavya Rao (Sample) on Sat, 5 Dec · 11:00 AM?",
    );
    assert.match(requestSummary(item, "reschedule", TODAY, { date: D1, startTime: "15:00" }), /^Ask an admin to move .* to Tomorrow · 3:00 PM\?$/);
  });
});

describe("submitting a reschedule", () => {
  it("offers only free sample times, never the visit's own current time", () => {
    const s = seedStaffDemo(NOW);
    const visit = s.visits.find((v) => v.id === "svis-7")!; // Dr Rao, D3 11:00
    const own = rescheduleSlots(s, visit, D3, NOW).map((x) => x.startTime);
    assert.ok(!own.includes("11:00"), "its current time is not offered");
    assert.ok(own.includes("11:15"));
    const d1 = rescheduleSlots(s, visit, D1, NOW).map((x) => x.startTime);
    assert.ok(!d1.includes("09:00"), "Dr Rao is busy with svis-1 at 09:00 on D1");
    assert.deepEqual(rescheduleSlots(s, visit, "2026-12-06", NOW), [], "Sunday is closed");
    assert.deepEqual(rescheduleSlots(s, visit, "2027-03-15", NOW), [], "outside the 90-day window");
    const today = rescheduleSlots(s, visit, TODAY, NOW).map((x) => x.startTime);
    assert.equal(today[0], "10:30", "today hides slots within 15 minutes");
  });

  it("submits a free time and refuses busy, invalid, same and out-of-window times", () => {
    const { store } = makeStore();
    refused(store.submit({ kind: "reschedule", visitId: "svis-7", date: D1, startTime: "09:00" }, ME), "SLOT_NOT_AVAILABLE");
    refused(store.submit({ kind: "reschedule", visitId: "svis-7", date: D3, startTime: "11:00" }, ME), "SAME_TIME");
    refused(store.submit({ kind: "reschedule", visitId: "svis-7", date: D1, startTime: "25:00" }, ME), "INVALID_INPUT");
    refused(store.submit({ kind: "reschedule", visitId: "svis-7", date: "2027-03-15", startTime: "09:00" }, ME), "OUTSIDE_WINDOW");
    refused(store.submit({ kind: "reschedule", visitId: "svis-7", date: TODAY, startTime: "10:15" }, ME), "SLOT_NOT_AVAILABLE");
    assert.equal(myRequestCounts(store.getSnapshot(), ME.userId).total, 0, "refusals save nothing");
    const r = ok(store.submit({ kind: "reschedule", visitId: "svis-7", date: D1, startTime: "15:00" }, ME));
    assert.deepEqual(r.request.requested, { date: D1, startTime: "15:00" });
  });

  it("tells the sender to pick another time when a slot is taken (not to reject)", () => {
    const msg = refusalMessage({ code: "SLOT_NOT_AVAILABLE", alternatives: [{ startTime: "09:15", endTime: "09:30" }] }, "requester");
    assert.equal(msg, "That time is no longer free. Free nearby: 9:15 AM. Pick another time.");
  });
});

describe("eligible visits and duplicates", () => {
  it("leaves out visits that are cancelled, started, or already have a pending request", () => {
    const { store } = makeStore();
    const ids = () => eligibleVisits(store.getSnapshot(), NOW).map((e) => e.visit.id);
    // Seed: svis-1, 2, 3 have pending requests; svis-4 is cancelled.
    assert.deepEqual(ids(), ["svis-5", "svis-6", "svis-7", "svis-8"]);
    ok(store.submit({ kind: "cancel", visitId: "svis-7" }, ME));
    assert.ok(!ids().includes("svis-7"));
    refused(store.submit({ kind: "cancel", visitId: "svis-7" }, ME), "DUPLICATE_REQUEST");
    refused(store.submit({ kind: "cancel", visitId: "svis-7" }, OTHER_DESK), "DUPLICATE_REQUEST");
    refused(store.submit({ kind: "cancel", visitId: "svis-4" }, ME), "VISIT_NOT_CHANGEABLE");
  });
});

describe("receptionists never decide", () => {
  it("cannot approve or reject their own or anyone's request, and the view never allows it", () => {
    const { store } = makeStore();
    const mine = ok(store.submit({ kind: "cancel", visitId: "svis-7" }, ME));
    refused(store.approve(mine.request.id, ME), "FORBIDDEN");
    refused(store.reject(mine.request.id, ME), "FORBIDDEN");
    refused(store.approve("sreq-1", ME), "FORBIDDEN");
    const s = store.getSnapshot();
    assert.equal(blockedReason(mine.request, ME, NOW), "not-admin");
    assert.equal(toRequestView(s, mine.request, ME, NOW).canDecide, false);
    assert.equal(s.requests.find((r) => r.id === mine.request.id)!.status, "pending");
  });

  it("the admin self-decision rule still holds", () => {
    const { store } = makeStore();
    const adminOwn = ok(store.submit({ kind: "cancel", visitId: "svis-8" }, ADMIN));
    refused(store.approve(adminOwn.request.id, ADMIN), "SELF_DECISION");
  });
});

describe("expiry and status", () => {
  it("a request not decided in 30 minutes expires, and the counts move with it", () => {
    const { store, setNow } = makeStore();
    const r = ok(store.submit({ kind: "cancel", visitId: "svis-7" }, ME));
    setNow(later(30));
    store.tick();
    const s = store.getSnapshot();
    assert.equal(s.requests.find((x) => x.id === r.request.id)!.status, "expired");
    assert.deepEqual(myRequestCounts(s, ME.userId), { pending: 0, approved: 0, rejected: 0, expired: 1, total: 1 });
    assert.equal(s.visits.find((v) => v.id === "svis-7")!.status, "scheduled", "an expired request changes nothing");
    assert.ok(eligibleVisits(s, later(30)).some((e) => e.visit.id === "svis-7"), "the visit can be requested again");
  });
});

describe("one shared store for receptionist and admin", () => {
  it("a receptionist's request reaches the admin queue, and the admin's decision reaches the receptionist", () => {
    const { store } = makeStore();
    let notified = 0;
    store.subscribe(() => notified++);
    const pendingBefore = filterRequests(store.getSnapshot(), "pending").length;

    const cancel = ok(store.submit({ kind: "cancel", visitId: "svis-7" }, ME));
    const move = ok(store.submit({ kind: "reschedule", visitId: "svis-8", date: D1, startTime: "15:00" }, ME));
    assert.equal(filterRequests(store.getSnapshot(), "pending").length, pendingBefore + 2, "admin queue grew");
    assert.equal(toRequestView(store.getSnapshot(), cancel.request, ADMIN, NOW).requestedByLabel, "A receptionist");

    ok(store.approve(cancel.request.id, ADMIN));
    ok(store.reject(move.request.id, ADMIN, "Doctor prefers mornings"));
    assert.equal(notified, 4);

    const s = store.getSnapshot();
    assert.deepEqual(myRequests(s, ME.userId, "approved").map((r) => r.id), [cancel.request.id]);
    const rejected = myRequests(s, ME.userId, "rejected")[0]!;
    assert.equal(rejected.note, "Doctor prefers mornings");
    assert.equal(toRequestView(s, rejected, ME, NOW).decidedByLabel, "Another admin");
    assert.equal(s.visits.find((v) => v.id === "svis-7")!.status, "cancelled", "approved: sample visit cancelled");
    assert.equal(s.visits.find((v) => v.id === "svis-8")!.startTime, "12:00", "rejected: sample visit unchanged");
    assert.deepEqual(myRequestCounts(s, ME.userId), { pending: 0, approved: 1, rejected: 1, expired: 0, total: 2 });
    assert.equal(filterRequests(s, "pending").length, pendingBefore, "admin queue shrank back");
  });

  it("pure rules and the store agree (no second set of rules)", () => {
    const s = seedStaffDemo(NOW);
    refused(approve(s, "sreq-1", ME, NOW), "FORBIDDEN");
    refused(reject(s, "sreq-1", ME, NOW), "FORBIDDEN");
  });
});

describe("navigation and links", () => {
  it("demo mode gives receptionists Requests and admins Approvals; defaults are unchanged", () => {
    assert.equal(navFor("receptionist").length, 4);
    assert.equal(navFor("receptionist", true).at(-1)!.href, "/staff/receptionist/requests");
    assert.ok(!navFor("admin", true).some((i) => i.key === "requests"));
    assert.equal(activeStaffItem("receptionist", "/staff/receptionist/requests/new", true)?.key, "requests");
    assert.equal(staffPageTitle("receptionist", "/staff/receptionist/requests/abc", true), "Requests");
  });

  it("request links carry only the filter, kind and ids", () => {
    assert.equal(staffPaths.requests(), "/staff/receptionist/requests");
    assert.equal(staffPaths.requests("approved"), "/staff/receptionist/requests?status=approved");
    assert.equal(staffPaths.request("req-101"), "/staff/receptionist/requests/req-101");
    assert.equal(staffPaths.newRequest(), "/staff/receptionist/requests/new");
    assert.equal(staffPaths.newRequest("svis-7", "reschedule"), "/staff/receptionist/requests/new?visit=svis-7&kind=reschedule");
    assert.equal(parseRequestKind("cancel"), "cancel");
    assert.equal(parseRequestKind("delete"), null);
  });
});

describe("isolation", () => {
  const SRC = join(import.meta.dirname, "../src");
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [relative(SRC, p)] : [];
    });
  const files = walk(SRC);

  it("request routes exist only in the receptionist workspace", () => {
    for (const f of ["index", "new", "[id]"]) assert.ok(files.includes(`app/staff/receptionist/requests/${f}.tsx`), f);
    assert.ok(!files.some((f) => f.startsWith("app/staff/admin/requests")));
  });

  it("request screens use the shared store, never their own copy or the real appointment API", () => {
    for (const f of files.filter((x) => x.startsWith("features/staff/components/requests/") || x === "features/staff/lib/requests.ts")) {
      const src = readFileSync(join(SRC, f), "utf8");
      assert.doesNotMatch(src, /createStaffDemoStore|seedStaffDemo|\/seed["']/, f);
      assert.doesNotMatch(src, /from "\.\.\/\.\.\/api\/|authedRequest|bookForPatient|cancelStaff|rescheduleStaff/, f);
      assert.doesNotMatch(src, /patients\/fixtures|AsyncStorage|localStorage|console\./, f);
    }
  });
});
